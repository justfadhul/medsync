/**
 * The Schedule page's dialogs: change a person's day (shift, on call, benches; only benches they are authorised
 * and competent for can be ticked), add leave or training, ask for a swap, the lead's decision on a swap, and the
 * week's rota printed on A4. Every change goes to the rota's history and the audit trail.
 */
import type { LabState } from "./lab-data";
import type {
  AwayKind,
  BenchId,
  DayPlan,
  Gap,
  ShiftKind,
  SwapReq,
  WorkShift,
} from "./lab-schedule-data";
import type { CSSProperties } from "react";
import { useState } from "react";

import { Button, Checkbox, NUM, RadioGroup, Segments } from "@/components/tether-kit";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { DialogCols, Group, Side } from "./desk-parts";
import { HOSPITAL, LEAD_ONLY, NOW, useLab } from "./lab-data";
import { byLine, Recorded } from "./lab-parts";
import { PrintPreview } from "./lab-print";
import {
  applySwap,
  AWAY_WORD,
  awayOf,
  BENCH_IDS,
  BENCHES,
  canWork,
  dayPlanOf,
  dayShort,
  dayWord,
  dropsFor,
  endOf,
  gapDiff,
  gapsOn,
  PEOPLE,
  planWord,
  rotaLog,
  schedOf,
  setDayPlan,
  SHIFTS,
  shiftTime,
  startOf,
  swapBlock,
  swapShiftWord,
  TODAY_I,
  tryRota,
  WEEK_WORD,
  WORK_SHIFTS,
} from "./lab-schedule-data";

const ROTA_DAYS = Array.from({ length: 14 - TODAY_I }, (_, i) => TODAY_I + i);
const PAST = "A past day stays as it was; the audit trail holds what happened";

export function ScheduleDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (!ask) return null;
  if (ask.kind === "sc_shift")
    return (
      <ShiftDialog
        key={`${ask.who}|${ask.day}|${ask.bench ?? ""}|${ask.shift ?? ""}`}
        who0={ask.who}
        day={ask.day}
        bench={ask.bench}
        shift={ask.shift}
        onClose={close}
      />
    );
  if (ask.kind === "sc_away") return <AwayDialog onClose={close} />;
  if (ask.kind === "sc_swap")
    return <SwapDialog key={ask.shift ?? ""} shift0={ask.shift} onClose={close} />;
  if (ask.kind === "sc_decide") return <DecideDialog key={ask.id} id={ask.id} onClose={close} />;
  if (ask.kind === "sc_print") return <PrintDialog week={ask.week} onClose={close} />;
  return null;
}

/** What a change opens and closes, in words. */
function GapLines({ opens, closes }: { opens: Gap[]; closes: Gap[] }) {
  if (!opens.length && !closes.length)
    return <span className="text-cap text-tk-ink-3">Coverage stays as it is.</span>;
  return (
    <div className="flex flex-col gap-1">
      {opens.map((g) => (
        <span key={`o${g.key}`} className="text-cap text-tk-ink">
          Opens a problem · {dayShort(g.day)}, {SHIFTS[g.shift].word.toLowerCase()}: {g.text}
        </span>
      ))}
      {closes.map((g) => (
        <span key={`c${g.key}`} className="text-cap text-tk-ink-2">
          Closes · {dayShort(g.day)}, {SHIFTS[g.shift].word.toLowerCase()}: {g.text}
        </span>
      ))}
    </div>
  );
}

/* ─── A person's day ─────────────────────────────────────────────────────────────────────────────── */

/** A person's plan for the day with them put in the slot the dialog was opened from, where they may work it. */
function intoSlot(
  s: LabState,
  p: DayPlan,
  who: string,
  bench?: BenchId,
  shift?: ShiftKind,
): DayPlan {
  if (!shift) return p;
  if (shift === "oncall") return { ...p, oncall: true };
  const fits = !bench || canWork(s, who, bench).ok;
  if (p.kind === "off") return { ...p, kind: shift, benches: bench && fits ? [bench] : [] };
  if (p.kind === shift && bench && fits && !p.benches.includes(bench))
    return { ...p, benches: BENCH_IDS.filter((x) => x === bench || p.benches.includes(x)) };
  return p;
}

function ShiftDialog({
  who0,
  day,
  bench,
  shift,
  onClose,
}: {
  who0: string;
  day: number;
  bench?: BenchId;
  shift?: ShiftKind;
  onClose: () => void;
}) {
  const { s, mut, say, me, lead, setAsk } = useLab();
  const sc = schedOf(s);
  const [who, setWho] = useState(who0);
  const [plan, setPlan] = useState<DayPlan>(() =>
    who0 ? dayPlanOf(sc, who0, day) : { kind: "off", oncall: false, benches: [] },
  );
  const before = who ? dayPlanOf(sc, who, day) : plan;
  const away = who ? awayOf(sc, who, day) : undefined;
  const after = tryRota(s, (x) => who && setDayPlan(x, who, day, plan));
  const diff = gapDiff(
    s,
    after,
    [day, day + 1].filter((d) => d < 14),
  );
  const same = planWord(before) === planWord(plan);
  const mine = sc.shifts.find((x) => x.who === me && x.day === day && x.kind !== "oncall");
  const missing = !lead
    ? LEAD_ONLY
    : day < TODAY_I
      ? PAST
      : !who
        ? "Choose a person"
        : same
          ? "Nothing changed yet"
          : plan.kind !== "off" && !plan.benches.length
            ? "Tick at least one bench"
            : undefined;
  const pickWho = (w: string) => {
    setWho(w);
    setPlan(intoSlot(s, dayPlanOf(sc, w, day), w, bench, shift));
  };
  const slot = shift
    ? `${bench ? `${BENCHES[bench].word}, ` : ""}${SHIFTS[shift].word.toLowerCase()}${shift === "oncall" ? "" : " shift"}`
    : "";
  /** What each person already has that day, and whether they may work the slot's bench. */
  const pickNote = (name: string) => {
    const p = dayPlanOf(sc, name, day);
    const a = awayOf(sc, name, day);
    return [
      bench && !canWork(s, name, bench).ok ? `not authorised on ${BENCHES[bench].word}` : "",
      p.kind === "off" ? "off" : `on the ${SHIFTS[p.kind].word.toLowerCase()} shift`,
      p.oncall ? "on call" : "",
      a ? `${AWAY_WORD[a.kind].toLowerCase()}${a.from ? ` from ${a.from}` : ", all day"}` : "",
    ]
      .filter(Boolean)
      .join(", ");
  };
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${who || (slot ? `${slot[0]!.toUpperCase()}${slot.slice(1)}` : "A shift")} · ${dayWord(day)}`}
      description={
        who
          ? `${PEOPLE.find((p) => p.name === who)?.role ?? ""}${slot ? ` · for the ${slot}` : ""}`
          : slot
            ? `Choose who takes the ${slot}`
            : "Choose who to put on this day"
      }
      submit="Save the rota"
      missing={missing}
      extra={
        !lead && mine && who === me && day >= TODAY_I ? (
          <Button onClick={() => setAsk({ kind: "sc_swap", shift: mine.id })}>
            Ask for a swap instead
          </Button>
        ) : undefined
      }
      onSubmit={() => {
        mut((d) => {
          setDayPlan(d.sched!, who, day, plan);
          rotaLog(
            d,
            me,
            "Changed a shift",
            `${who}, ${dayWord(day)}: ${planWord(before)} → ${planWord(plan)}`,
          );
        });
        say(`Rota saved: ${who}, ${dayWord(day)}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What the change does"
        aside={
          <>
            <Recorded
              head={`Rota change · ${who || "no one chosen"}, ${dayShort(day)}`}
              lines={[`Was: ${planWord(before)}`, `Becomes: ${planWord(plan)}`]}
              after={byLine(me)}
            />
            <Side label="Coverage">
              <GapLines {...diff} />
            </Side>
          </>
        }
      >
        {!who0 ? (
          <PickField<string>
            label="Person"
            value={who}
            onChange={pickWho}
            placeholder="Choose a person"
            options={PEOPLE.map((p) => ({
              value: p.name,
              label: `${p.name} · ${p.role} · ${pickNote(p.name)}`,
            }))}
          />
        ) : null}
        {away ? (
          <Inset>
            <span className="font-medium">
              {AWAY_WORD[away.kind]}
              {away.from ? ` from ${away.from}` : ", all day"}
            </span>
            <span className="text-cap text-tk-ink-2">{away.what}</span>
          </Inset>
        ) : null}
        {who ? (
          <>
            <RadioGroup<WorkShift | "off">
              label="Shift"
              value={plan.kind}
              onChange={(k) =>
                setPlan((p) => ({ ...p, kind: k, benches: k === "off" ? [] : p.benches }))
              }
              options={[
                { value: "off", label: "Off" },
                ...WORK_SHIFTS.map((k) => ({
                  value: k,
                  label: SHIFTS[k].word,
                  note: shiftTime(k),
                })),
              ]}
            />
            <Checkbox
              label="On call"
              note={`24 h from ${SHIFTS.oncall.from}, by phone`}
              checked={plan.oncall}
              onChange={(e) => setPlan((p) => ({ ...p, oncall: e.target.checked }))}
            />
            <Group label="Benches on this shift">
              <div className="flex flex-col gap-1.5">
                {BENCH_IDS.map((b) => {
                  const fit = canWork(s, who, b);
                  const on = plan.benches.includes(b);
                  const reason =
                    plan.kind === "off"
                      ? "Choose a shift first"
                      : !fit.ok && !on
                        ? fit.why.join("; ")
                        : undefined;
                  return (
                    <Checkbox
                      key={b}
                      label={BENCHES[b].word}
                      note={
                        fit.ok
                          ? fit.basis.join(" · ")
                          : on
                            ? `Untick: ${fit.why.join("; ")}`
                            : undefined
                      }
                      disabledReason={reason}
                      checked={on}
                      onChange={(e) =>
                        setPlan((p) => ({
                          ...p,
                          benches: e.target.checked
                            ? BENCH_IDS.filter((x) => x === b || p.benches.includes(x))
                            : p.benches.filter((x) => x !== b),
                        }))
                      }
                    />
                  );
                })}
              </div>
            </Group>
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Leave and training ─────────────────────────────────────────────────────────────────────────── */

const FROM_OPTS = [
  { value: "all", label: "All day" },
  { value: "12:00", label: "From 12:00" },
  { value: "13:00", label: "From 13:00" },
  { value: "14:00", label: "From 14:00" },
];

function AwayDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [who, setWho] = useState("");
  const [kind, setKind] = useState<AwayKind | null>(null);
  const [day, setDay] = useState("");
  const [from, setFrom] = useState("all");
  const [what, setWhat] = useState("");
  const d = day === "" ? -1 : Number(day);
  const sc = schedOf(s);
  const clash = who && d >= 0 ? awayOf(sc, who, d) : undefined;
  const after = tryRota(s, (x) => {
    if (who && d >= 0 && kind)
      x.away.push({
        id: "try",
        who,
        day: d,
        kind,
        from: from === "all" ? undefined : from,
        what,
        by: me,
      });
  });
  const diff =
    d >= 0
      ? gapDiff(
          s,
          after,
          [d, d + 1].filter((x) => x < 14),
        )
      : { opens: [], closes: [] };
  const missing = !lead
    ? LEAD_ONLY
    : !who
      ? "Choose a person"
      : !kind
        ? "Choose leave or training"
        : d < 0
          ? "Choose the day"
          : clash
            ? `${who} already has ${AWAY_WORD[clash.kind].toLowerCase()} that day`
            : !what.trim()
              ? "Say what it is"
              : undefined;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Add leave or training"
      submit="Add to the rota"
      missing={missing}
      onSubmit={() => {
        mut((x) => {
          const sc2 = x.sched!;
          sc2.seq += 1;
          sc2.away.push({
            id: `aw-n${sc2.seq}`,
            who,
            day: d,
            kind: kind!,
            from: from === "all" ? undefined : from,
            what: what.trim(),
            by: me,
          });
          rotaLog(
            x,
            me,
            `Added ${AWAY_WORD[kind!].toLowerCase()}`,
            `${who}, ${dayWord(d)}${from === "all" ? "" : ` from ${from}`}: ${what.trim()}`,
          );
        });
        say(`${AWAY_WORD[kind!]} added: ${who}, ${dayWord(d)}.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What it does"
        aside={
          <>
            <Recorded
              head={`${kind ? AWAY_WORD[kind] : "Leave or training"} · ${who || "no one chosen"}`}
              lines={[
                d >= 0
                  ? `${dayWord(d)}${from === "all" ? ", all day" : ` from ${from}`}`
                  : "No day chosen",
                what.trim() || null,
                who && d >= 0 ? `On the rota that day: ${planWord(dayPlanOf(sc, who, d))}` : null,
              ]}
              after={byLine(me)}
            />
            <Side label="Coverage">
              <GapLines {...diff} />
            </Side>
          </>
        }
      >
        <PickField<string>
          label="Person"
          value={who}
          onChange={setWho}
          placeholder="Choose a person"
          options={PEOPLE.map((p) => ({ value: p.name, label: `${p.name} · ${p.role}` }))}
        />
        <RadioGroup<AwayKind>
          label="Kind"
          value={kind}
          onChange={setKind}
          options={[
            { value: "leave", label: "Leave", note: "Annual, sick, study or compassionate" },
            {
              value: "training",
              label: "Training",
              note: "Off the bench, on a course or an instrument",
            },
          ]}
        />
        <div className="grid gap-3 @xl:grid-cols-2">
          <PickField<string>
            label="Day"
            value={day}
            onChange={setDay}
            placeholder="Choose the day"
            options={ROTA_DAYS.map((x) => ({ value: String(x), label: dayWord(x) }))}
          />
          <PickField<string>
            label="Part of the day"
            value={from}
            onChange={setFrom}
            options={FROM_OPTS}
          />
        </div>
        <TextField
          label="What it is"
          value={what}
          onChange={setWhat}
          placeholder="Annual leave, half day"
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Swaps ──────────────────────────────────────────────────────────────────────────────────────── */

function SwapCheck({ s, r }: { s: LabState; r: Pick<SwapReq, "mine" | "theirs" | "to" | "by"> }) {
  const sc = schedOf(s);
  const block = swapBlock(s, r);
  if (block) return <span className="text-cap text-tk-ink">{block}</span>;
  const mine = sc.shifts.find((x) => x.id === r.mine)!;
  const theirs = r.theirs ? sc.shifts.find((x) => x.id === r.theirs) : undefined;
  const lines = [
    ...dropsFor(s, mine, r.to).map(
      (b) =>
        `${BENCHES[b].word} comes off ${dayShort(mine.day)}: ${r.to} — ${canWork(s, r.to, b).why.join("; ")}`,
    ),
    ...(theirs
      ? dropsFor(s, theirs, r.by).map(
          (b) =>
            `${BENCHES[b].word} comes off ${dayShort(theirs.day)}: ${r.by} — ${canWork(s, r.by, b).why.join("; ")}`,
        )
      : []),
  ];
  const after = tryRota(s, (x) => {
    applySwap(s, x, { ...r, id: "try", why: "", at: "", state: "asked", words: [""] });
  });
  const days = [mine.day, theirs?.day].filter((x): x is number => x !== undefined);
  const diff = gapDiff(
    s,
    after,
    [...new Set(days.flatMap((x) => [x, x + 1]))].filter((x) => x < 14),
  );
  return (
    <div className="flex flex-col gap-1.5">
      {lines.length ? (
        lines.map((l) => (
          <span key={l} className="text-cap text-tk-ink">
            {l}
          </span>
        ))
      ) : (
        <span className="text-cap text-tk-ink-2">
          Each person is authorised and competent for every bench on the shift they take.
        </span>
      )}
      <GapLines {...diff} />
    </div>
  );
}

function SwapDialog({ shift0, onClose }: { shift0?: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const sc = schedOf(s);
  const mineOpts = sc.shifts
    .filter((x) => x.who === me && x.day >= TODAY_I)
    .sort((a, b) => a.day - b.day);
  const [mine, setMine] = useState(shift0 ?? "");
  const [to, setTo] = useState("");
  const [theirs, setTheirs] = useState("none");
  const [why, setWhy] = useState("");
  const theirOpts = sc.shifts
    .filter((x) => x.who === to && x.day >= TODAY_I)
    .sort((a, b) => a.day - b.day);
  const r = { mine, theirs: theirs === "none" ? undefined : theirs, to, by: me };
  const block = mine && to ? swapBlock(s, r) : undefined;
  const m = sc.shifts.find((x) => x.id === mine);
  const t = sc.shifts.find((x) => x.id === r.theirs);
  const missing = !mineOpts.length
    ? `${me} has no shift from today on`
    : !mine
      ? "Choose your shift"
      : !to
        ? "Choose who takes it"
        : block
          ? block
          : !why.trim()
            ? "Say why"
            : undefined;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Ask for a swap"
      description="The laboratory lead approves it before the rota changes."
      submit="Ask the lead"
      missing={missing}
      onSubmit={() => {
        mut((d) => {
          const x = d.sched!;
          x.seq += 1;
          x.swaps.unshift({
            id: `sw-n${x.seq}`,
            by: me,
            mine,
            theirs: r.theirs,
            to,
            why: why.trim(),
            at: `${NOW.day}, ${NOW.time}`,
            state: "asked",
            words: [swapShiftWord(m!), t ? swapShiftWord(t) : undefined],
          });
          rotaLog(
            d,
            me,
            "Asked for a swap",
            `${dayWord(m!.day)} ${SHIFTS[m!.kind].word.toLowerCase()} to ${to}${t ? `, for ${dayWord(t.day)} ${SHIFTS[t.kind].word.toLowerCase()}` : ""}`,
          );
        });
        say(`Swap asked. ${to} and the lead can see it under Swaps, leave and changes.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The check"
        aside={
          <>
            <Recorded
              head={`Swap request · ${me}`}
              lines={[
                m ? `Gives: ${swapShiftWord(m)}` : "No shift chosen",
                to ? (t ? `Takes: ${swapShiftWord(t)}` : `${to} covers it; nothing back`) : null,
                "Waits for the laboratory lead",
              ]}
              after={byLine(me)}
            />
            {mine && to ? (
              <Side label="Authorisation and coverage">
                <SwapCheck s={s} r={r} />
              </Side>
            ) : null}
          </>
        }
      >
        <PickField<string>
          label="Your shift"
          value={mine}
          onChange={setMine}
          placeholder={mineOpts.length ? "Choose your shift" : "No shift from today on"}
          options={mineOpts.map((x) => ({ value: x.id, label: swapShiftWord(x) }))}
        />
        <PickField<string>
          label="Who takes it"
          value={to}
          onChange={(v) => {
            setTo(v);
            setTheirs("none");
          }}
          placeholder="Choose a person"
          options={PEOPLE.filter((p) => p.name !== me).map((p) => ({
            value: p.name,
            label: `${p.name} · ${p.role}`,
          }))}
        />
        {to ? (
          <PickField<string>
            label="Their shift you take"
            value={theirs}
            onChange={setTheirs}
            options={[
              { value: "none", label: "None: they cover mine" },
              ...theirOpts.map((x) => ({ value: x.id, label: swapShiftWord(x) })),
            ]}
          />
        ) : null}
        <TextField
          label="Why"
          value={why}
          onChange={setWhy}
          rows={2}
          placeholder="A family wedding on Saturday"
        />
      </DialogCols>
    </FormDialog>
  );
}

function DecideDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const r = schedOf(s).swaps.find((x) => x.id === id);
  const [note, setNote] = useState("");
  if (!r) return null;
  const block = swapBlock(s, r);
  const decide = (yes: boolean) => {
    let dropped: string[] = [];
    mut((d) => {
      const x = d.sched!.swaps.find((y) => y.id === id)!;
      if (yes) dropped = applySwap(d, d.sched!, x);
      x.state = yes ? "approved" : "declined";
      x.decided = { by: me, at: `${NOW.day}, ${NOW.time}`, note: note.trim() || undefined };
      rotaLog(
        d,
        me,
        yes ? "Approved a swap" : "Declined a swap",
        `${x.by} and ${x.to}: ${x.words[0]}${x.words[1] ? ` for ${x.words[1]}` : ""}${dropped.length ? `; ${dropped.join("; ")}` : ""}${note.trim() ? `; ${note.trim()}` : ""}`,
      );
    });
    say(yes ? `Swap approved. The rota now shows it.` : "Swap declined. The asker sees your note.");
    onClose();
  };
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Swap · ${r.by} and ${r.to}`}
      description={`Asked ${r.at}`}
      submit="Approve the swap"
      missing={!lead ? LEAD_ONLY : block}
      onSubmit={() => decide(true)}
      extra={
        <Button disabledReason={!lead ? LEAD_ONLY : undefined} onClick={() => decide(false)}>
          Decline
        </Button>
      }
    >
      <DialogCols
        asideLabel="The check"
        aside={
          <>
            <Side label="Authorisation and coverage">
              <SwapCheck s={s} r={r} />
            </Side>
            <Recorded
              head="Swap approved"
              title="On approval, recorded as"
              lines={[
                `${r.to} takes ${r.words[0]}`,
                r.words[1] ? `${r.by} takes ${r.words[1]}` : null,
              ]}
              after={byLine(me)}
            />
          </>
        }
      >
        <Inset>
          <span className="font-medium">{r.by}</span>
          <span className="text-cap text-tk-ink-2">Gives: {r.words[0]}</span>
          <span className="text-cap text-tk-ink-2">
            {r.words[1] ? `Takes from ${r.to}: ${r.words[1]}` : `${r.to} covers it; nothing back`}
          </span>
          <span className="text-cap text-tk-ink-3">“{r.why}”</span>
        </Inset>
        <TextField label="Note to them" optional value={note} onChange={setNote} rows={2} />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Print ──────────────────────────────────────────────────────────────────────────────────────── */

const P_TH: CSSProperties = {
  border: "0.2mm solid #cdd2de",
  padding: "1mm 1.2mm",
  textAlign: "left",
  fontWeight: 600,
  verticalAlign: "top",
};
const P_TD: CSSProperties = {
  border: "0.2mm solid #cdd2de",
  padding: "1mm 1.2mm",
  verticalAlign: "top",
};

function RotaSheet({ s, week }: { s: LabState; week: 0 | 1 }) {
  const sc = schedOf(s);
  const days = Array.from({ length: 7 }, (_, i) => week * 7 + i);
  return (
    <div className="flex flex-col" style={{ gap: "3mm" }}>
      <div>
        <div style={{ fontSize: "1.4em", fontWeight: 600 }}>
          Laboratory rota · {WEEK_WORD[week]}
        </div>
        <div>
          {HOSPITAL} · printed {NOW.day}, {NOW.time}
          {week === 1 ? " · draft" : ""}
        </div>
      </div>
      <table style={{ borderCollapse: "collapse", width: "100%", tableLayout: "fixed" }}>
        <thead>
          <tr>
            <th style={{ ...P_TH, width: "17%" }}>Person</th>
            {days.map((d) => (
              <th key={d} style={P_TH}>
                {dayShort(d)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PEOPLE.map((p) => (
            <tr key={p.name}>
              <th style={{ ...P_TH, fontWeight: 400 }}>
                <div style={{ fontWeight: 600 }}>{p.name}</div>
                <div>{p.role}</div>
              </th>
              {days.map((d) => {
                const list = sc.shifts.filter((x) => x.who === p.name && x.day === d);
                const a = awayOf(sc, p.name, d);
                return (
                  <td key={d} style={P_TD}>
                    {list.map((x) => (
                      <div key={x.id} className={NUM}>
                        <b>{SHIFTS[x.kind].word}</b>{" "}
                        {x.kind === "oncall" ? "24 h" : `${startOf(x)}–${endOf(x)}`}
                        {x.benches.length ? (
                          <div>{x.benches.map((b) => BENCHES[b].short).join(", ")}</div>
                        ) : null}
                      </div>
                    ))}
                    {a ? (
                      <div>
                        <i>
                          {AWAY_WORD[a.kind]}
                          {a.from ? ` from ${a.from}` : ""}
                        </i>
                      </div>
                    ) : null}
                    {!list.length && !a ? "Off" : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        <div style={{ fontWeight: 600 }}>Coverage problems</div>
        {days.flatMap((d) => gapsOn(s, d).map((g) => ({ d, g }))).length ? (
          days.flatMap((d) =>
            gapsOn(s, d).map((g) => (
              <div key={g.key}>
                {dayShort(d)}, {SHIFTS[g.shift].word.toLowerCase()}: {g.text}
              </div>
            )),
          )
        ) : (
          <div>None.</div>
        )}
      </div>
      <div>
        Benches: {BENCH_IDS.map((b) => `${BENCHES[b].short} ${BENCHES[b].word}`).join(" · ")}. Shift
        times are the lab&apos;s own sample setting. Swaps go through the laboratory lead.
      </div>
      <div>Laboratory lead: ______________________ Signature and date: ______________________</div>
    </div>
  );
}

function PrintDialog({ week: week0, onClose }: { week: 0 | 1; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [week, setWeek] = useState<0 | 1>(week0);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Print the rota"
      description="A4, for the notice board"
      submit="Print"
      onSubmit={() => {
        mut((d) => {
          d.prints.unshift({ at: NOW.time, what: `Rota · ${WEEK_WORD[week]}`, by: me });
          d.seq += 1;
          d.audit.unshift({
            id: `au${d.seq}`,
            day: 0,
            at: NOW.time,
            who: me,
            cat: "Set-up",
            action: "Rota: printed",
            details: WEEK_WORD[week],
          });
        });
        say("The rota went to the printer.");
        onClose();
      }}
    >
      <Segments<"0" | "1">
        label="Week"
        value={String(week) as "0" | "1"}
        onChange={(v) => setWeek(v === "1" ? 1 : 0)}
        options={[
          { value: "0", label: "This week" },
          { value: "1", label: "Next week" },
        ]}
      />
      <div className="min-w-0">
        <PrintPreview paper="A4" head={`${HOSPITAL} · Laboratory rota · ${WEEK_WORD[week]}`}>
          <RotaSheet s={s} week={week} />
        </PrintPreview>
      </div>
    </FormDialog>
  );
}
