/**
 * Downtime's newer dialogs: declare a downtime live (lead), end it, close it with its summary (lead), return a
 * used paper form, the second person's check of a typed-in form and the lead's resolution of a mismatch, edit a
 * continuity plan (lead), and check the downtime kit. Each says back what it will record before it records it.
 */
import type { PaperForm } from "./lab-data";
import type { FixHow, PlanContact, PlanStep, Scenario, Told } from "./lab-downtime-data";
import { useState } from "react";
import { PlusIcon, Trash2Icon } from "lucide-react";

import { Button, Checkbox, Code, ICON, Select } from "@/components/tether-kit";
import { ChipPick, LockedUnit, minsOf, parseTime, quickTimes, TimeTyped } from "./desk-fields";
import { FormDialog, Inset, PickField, TextField } from "./desk-frame";
import { Change, DialogCols, Group, Related, Side } from "./desk-parts";
import { LEAD_ONLY, log, NOW, PTS, test, TESTS, useLab } from "./lab-data";
import {
  closingFigures,
  FIX_WORD,
  liveDowntime,
  minsSay,
  OWNERS,
  SCENARIO_DOWN,
  SCENARIOS,
  TOLD_WORD,
} from "./lab-downtime-data";
import { clockOf, periodName } from "./lab-downtime-views";
import { byLine, ChipsMulti, opts, Recorded } from "./lab-parts";
import { cellError, partsOf, valuesOf } from "./lab-readout";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/* ─── Declare a downtime, live ────────────────────────────────────────────────────────────────────── */

const HAND = ["0", "10", "25"] as const;

export function DeclareDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [sc, setSc] = useState<Scenario | "">("");
  const [from, setFrom] = useState(NOW.time);
  const [why, setWhy] = useState("");
  const [told, setTold] = useState<Told[]>([]);
  const [hand, setHand] = useState<(typeof HAND)[number]>("10");
  const f = parseTime(from);
  const live = liveDowntime(s);
  const blank = s.forms
    .filter((x) => x.state === "reserved")
    .sort((a, b) => a.no.localeCompare(b.no));
  const n = Number(hand);
  const give = blank.slice(0, n);
  const plan = sc ? s.dt.plans.find((p) => p.scenario === sc) : undefined;
  const late = f && minsOf(f)! > minsOf(NOW.time)! ? `Later than now (${NOW.time})` : undefined;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Declare a downtime"
      submit="Declare the downtime"
      missing={
        !lead
          ? LEAD_ONLY
          : live
            ? `${live.id} is live: end it first`
            : !sc
              ? "Choose the scenario"
              : !f
                ? "Add when it started"
                : (late ??
                  (why.trim().length < 4
                    ? "Say why"
                    : !told.length
                      ? "Say who was told"
                      : undefined))
      }
      onSubmit={() => {
        let id = "";
        mut((d) => {
          d.seq += 1;
          id = `DT-${String(d.seq).padStart(2, "0")}`;
          d.downtime.unshift({
            id,
            from: `${NOW.day}, ${f}`,
            to: null,
            why: why.trim(),
            by: me,
            scenario: sc as Scenario,
            told: told.map((t) => TOLD_WORD[t]),
            declaredBy: me,
          });
          for (const g of give) {
            const x = d.forms.find((y) => y.no === g.no)!;
            x.state = "issued";
            x.period = id;
          }
          log(
            d,
            me,
            "Downtime",
            "Declared a downtime",
            `${id} · ${SCENARIO_DOWN[sc as Scenario]} · from ${f} · told ${told.map((t) => TOLD_WORD[t]).join(", ")}${give.length ? ` · forms ${give[0]!.no} to ${give.at(-1)!.no} handed out` : ""}`,
          );
        });
        say(`Downtime declared. Every page shows it until it is ended.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={sc ? `Downtime · ${SCENARIO_DOWN[sc]}` : "Downtime"}
              lines={[
                `${NOW.day}, from ${f ?? "…"} · live until ended`,
                why.trim(),
                told.length && `Told: ${told.map((t) => TOLD_WORD[t]).join(", ")}`,
                give.length
                  ? `Forms ${give[0]!.no} to ${give.at(-1)!.no} handed out`
                  : "No forms handed out",
                "Every page of the desk shows the downtime",
                byLine(me),
              ]}
            />
            {plan ? (
              <Side label={`The ${SCENARIO_DOWN[plan.scenario].toLowerCase()} plan`}>
                <Related
                  empty="No steps."
                  rows={plan.steps.slice(0, 4).map((st, i) => ({
                    key: st.id,
                    title: `${i + 1}. ${st.text}`,
                    note: st.owner,
                  }))}
                />
              </Side>
            ) : null}
          </>
        }
      >
        <ChipPick<Scenario>
          label="Scenario"
          value={sc}
          onChange={setSc}
          options={SCENARIOS.map((k) => ({ value: k, label: SCENARIO_DOWN[k] }))}
        />
        <TimeTyped
          label="Started"
          day="Today"
          value={from}
          onChange={setFrom}
          error={late}
          picks={quickTimes(NOW.time)}
        />
        <TextField label="Why" value={why} onChange={setWhy} rows={2} />
        <ChipsMulti<Told>
          label="Who was told"
          value={told}
          onChange={setTold}
          options={opts(TOLD_WORD)}
        />
        <ChipPick
          label="Numbered forms to hand out"
          value={hand}
          onChange={setHand}
          options={HAND.map((h) => ({
            value: h,
            label: h === "0" ? "None" : `${h} forms`,
            disabledReason:
              Number(h) > blank.length ? `Only ${blank.length} blank forms in stock` : undefined,
          }))}
          note={`${blank.length} blank forms in stock`}
        />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── End it ──────────────────────────────────────────────────────────────────────────────────────── */

export function EndDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const p = s.downtime.find((x) => x.id === id)!;
  const out = s.forms.filter((f) => f.period === id && f.state === "issued");
  const [to, setTo] = useState(NOW.time);
  const [blankBack, setBlankBack] = useState<string[]>([]);
  const t = parseTime(to);
  const start = clockOf(p.from);
  const early = t && minsOf(t)! < minsOf(start)! ? `Before it started (${start})` : undefined;
  const gone = out.filter((f) => !blankBack.includes(f.no));
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`End the downtime · ${periodName(p)}`}
      submit="End the downtime"
      missing={!t ? "Add when it ended" : early}
      onSubmit={() => {
        mut((d) => {
          const x = d.downtime.find((y) => y.id === id)!;
          x.to = `${NOW.day}, ${t}`;
          x.endedBy = me;
          for (const no of blankBack) {
            const fm = d.forms.find((y) => y.no === no)!;
            fm.state = "reserved";
            fm.period = undefined;
          }
          log(
            d,
            me,
            "Downtime",
            "Ended a downtime",
            `${id} at ${t}${gone.length ? ` · not back: ${gone.map((f) => f.no).join(", ")}` : ""}`,
          );
        });
        say(
          gone.length
            ? `Downtime ended. ${plural(gone.length, "form")} not back, flagged missing.`
            : "Downtime ended. Type every used form back in, then close it with a summary.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`${id} ended`}
            lines={[
              `${start} to ${t ?? "…"}`,
              blankBack.length && `${plural(blankBack.length, "form")} back blank, to stock`,
              gone.length && `Flagged missing: ${gone.map((f) => f.no).join(", ")}`,
              "The desk-wide banner goes",
              byLine(me),
            ]}
          />
        }
      >
        <TimeTyped
          label="Ended at"
          day="Today"
          value={to}
          onChange={setTo}
          error={early}
          picks={quickTimes(NOW.time)}
        />
        {out.length ? (
          <ChipsMulti<string>
            label="Forms still out that came back blank"
            value={blankBack}
            onChange={setBlankBack}
            options={out.map((f) => ({ value: f.no, label: f.no }))}
            note="Return used forms first. Any form not back is flagged missing."
          />
        ) : (
          <span className="text-cap text-tk-ink-3">Every form handed out is back.</span>
        )}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Close it, with the summary ──────────────────────────────────────────────────────────────────── */

export function CloseDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const p = s.downtime.find((x) => x.id === id)!;
  const f = closingFigures(s, p, NOW.time);
  const [lessons, setLessons] = useState("");
  const [ack, setAck] = useState(false);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Close the downtime · ${periodName(p)}`}
      submit="Close the downtime"
      missing={
        !lead
          ? LEAD_ONLY
          : p.to === null
            ? "End the downtime first"
            : f.toEnter
              ? `${plural(f.toEnter, "form")} still to type in`
              : f.checks
                ? `${plural(f.checks, "typed-in form")} not yet checked by a second person`
                : f.missing.length && !ack
                  ? "Say the missing forms were searched for and reported"
                  : lessons.trim().length < 6
                    ? "Write the lessons"
                    : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.downtime.find((y) => y.id === id)!;
          x.closing = {
            by: me,
            at: `${NOW.day}, ${NOW.time}`,
            mins: f.mins,
            paper: f.paper,
            backEntered: f.backEntered,
            missing: f.missing,
            lessons: lessons.trim(),
          };
          log(
            d,
            me,
            "Downtime",
            "Closed a downtime",
            `${id} · ${minsSay(f.mins)} · ${f.paper} on paper · ${f.backEntered} typed in · missing ${f.missing.join(", ") || "none"}`,
          );
        });
        say(`${id} closed with its summary.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="The closing summary"
        aside={
          <Recorded
            title="The closing summary"
            head={`${id} · ${periodName(p)}`}
            lines={[
              `Duration ${minsSay(f.mins)} (${clockOf(p.from)} to ${p.to ? clockOf(p.to) : "now"})`,
              `Results issued on paper: ${f.paper}`,
              `Results typed back in: ${f.backEntered}`,
              `Forms missing: ${f.missing.length ? f.missing.join(", ") : "none"}`,
              lessons.trim() && `Lessons: ${lessons.trim()}`,
              byLine(me),
            ]}
          />
        }
      >
        <Group label="Before it can close">
          <ul className="text-ui text-tk-ink m-0 flex list-none flex-col gap-1 p-0">
            <li>{p.to ? `Ended at ${clockOf(p.to)}` : "Still live: end it first"}</li>
            <li>
              {f.toEnter
                ? `${plural(f.toEnter, "form")} still to type in`
                : "Every used form typed in"}
            </li>
            <li>
              {f.checks
                ? `${plural(f.checks, "typed-in form")} waiting for the second check`
                : "Every typed-in form checked against the paper"}
            </li>
          </ul>
        </Group>
        {f.missing.length ? (
          <Checkbox
            label={`Missing ${f.missing.join(", ")}: searched for and reported to the lead`}
            checked={ack}
            onChange={(e) => setAck(e.target.checked)}
          />
        ) : null}
        <TextField label="Lessons" value={lessons} onChange={setLessons} rows={3} />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── A used form comes back ──────────────────────────────────────────────────────────────────────── */

export function ReturnDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const out = s.forms.filter((f) => f.state === "issued");
  const [no, setNo] = useState(out[0]?.no ?? "");
  const [use, setUse] = useState<"used" | "spoilt">("used");
  const [tid, setTid] = useState("");
  const [pt, setPt] = useState("");
  const [times, setTimes] = useState({ collected: "", received: "", released: "" });
  const c = parseTime(times.collected);
  const r = parseTime(times.received);
  const rel = parseTime(times.released);
  const fm = out.find((f) => f.no === no);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Return a used form"
      submit={use === "used" ? "Back, to type in" : "Back, spoilt"}
      missing={
        !fm
          ? "Choose the form number"
          : use === "spoilt"
            ? undefined
            : !tid
              ? "Choose the test written on the form"
              : pt.trim().length < 4
                ? "Type the hospital number written on the form"
                : !c || !r || !rel
                  ? "Type the three times from the form"
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.forms.find((y) => y.no === no)!;
          if (use === "spoilt") {
            x.state = "voided";
          } else {
            x.state = "to_enter";
            x.test = tid;
            x.written = {
              no: pt.trim().toUpperCase(),
              collected: c!,
              received: r!,
              released: rel!,
            };
          }
          log(
            d,
            me,
            "Downtime",
            use === "spoilt" ? "Returned a spoilt form" : "Returned a used form",
            `${no}${use === "used" ? ` · ${test(tid).name}` : ""}`,
          );
        });
        say(
          use === "spoilt"
            ? `${no} returned spoilt.`
            : `${no} back. It waits in Enter paper forms.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={fm ? `Form ${fm.no}${fm.period ? ` · ${fm.period}` : ""}` : "Form"}
            lines={[
              use === "spoilt" ? "Spoilt: void, kept in the box" : tid && test(tid).name,
              use === "used" && pt.trim() && `Hospital number ${pt.trim().toUpperCase()}`,
              use === "used" &&
                c &&
                r &&
                rel &&
                `Collected ${c}, received ${r}, released on paper ${rel}`,
              use === "used" && "Waits in Enter paper forms",
              byLine(me),
            ]}
          />
        }
      >
        <PickField
          label="Form number"
          value={no}
          onChange={setNo}
          placeholder="Choose a form out on the bench"
          options={out.map((f) => ({
            value: f.no,
            label: `${f.no}${f.period ? ` · ${f.period}` : ""}`,
          }))}
        />
        <ChipPick
          label="The form"
          value={use}
          onChange={setUse}
          options={[
            { value: "used", label: "Used for a result" },
            { value: "spoilt", label: "Spoilt" },
          ]}
        />
        {use === "used" ? (
          <>
            <PickField
              label="Test written on the form"
              value={tid}
              onChange={setTid}
              placeholder="Choose the test"
              options={TESTS.map((t) => ({ value: t.id, label: t.name }))}
            />
            <TextField
              label="Hospital number written on the form"
              value={pt}
              onChange={setPt}
              placeholder="SH-0000"
            />
            <div className="grid gap-3 @2xl:grid-cols-3">
              <TimeTyped
                label="Collected"
                day="Today"
                value={times.collected}
                onChange={(v) => setTimes({ ...times, collected: v })}
              />
              <TimeTyped
                label="Received"
                day="Today"
                value={times.received}
                onChange={(v) => setTimes({ ...times, received: v })}
              />
              <TimeTyped
                label="Released on paper"
                day="Today"
                value={times.released}
                onChange={(v) => setTimes({ ...times, released: v })}
              />
            </div>
          </>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── The second person's check ───────────────────────────────────────────────────────────────────── */

const same = (a: string, b: string) => {
  const x = a.trim();
  const y = b.trim();
  if (!x || !y) return x === y;
  const nx = Number(x);
  const ny = Number(y);
  return Number.isFinite(nx) && Number.isFinite(ny)
    ? nx === ny
    : x.toLowerCase() === y.toLowerCase();
};

/** The pairs a check compares: what was typed in, and the name each goes by. */
function pairsOf(s: ReturnType<typeof useLab>["s"], f: PaperForm) {
  const sp = s.specs.find((x) => x.downtimeForm === f.no)!;
  const t = test(sp.test);
  const vals = valuesOf(sp);
  return {
    sp,
    t,
    pairs: [
      { key: "no", name: "Hospital number", entered: PTS[sp.pt]!.no },
      { key: "collected", name: "Collected", entered: sp.collected },
      { key: "received", name: "Received", entered: sp.received ?? "" },
      ...partsOf(t)
        .filter((p) => vals[p.id] !== undefined)
        .map((p) => ({ key: p.id, name: p.name, entered: vals[p.id] ?? "" })),
    ],
  };
}

export function CheckDialog({ no, onClose }: { no: string; onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const f = s.forms.find((x) => x.no === no)!;
  const { sp, t, pairs } = pairsOf(s, f);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const set = (k: string, v: string) => setTyped({ ...typed, [k]: v });
  const read = (k: string) =>
    k === "collected" || k === "received" ? (parseTime(typed[k] ?? "") ?? "") : (typed[k] ?? "");
  const gap = pairs.find((p) => !read(p.key).trim());
  const parts = partsOf(t);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Check form ${no} against the paper`}
      submit="Compare with the entry"
      missing={
        sp.enteredBy === me
          ? "You typed this one in. A second person checks it; change who is signed in under Demo."
          : gap
            ? `Type ${gap.name.toLowerCase()} from the paper`
            : undefined
      }
      onSubmit={() => {
        const diff = pairs.filter((p) => !same(read(p.key), p.entered)).map((p) => p.name);
        mut((d) => {
          const x = d.forms.find((y) => y.no === no)!;
          x.check = {
            by: me,
            at: NOW.time,
            typed: Object.fromEntries(pairs.map((p) => [p.key, read(p.key)])),
            diff,
            state: diff.length ? "mismatch" : "match",
          };
          log(
            d,
            me,
            "Downtime",
            diff.length ? "Second check found a mismatch" : "Second check matched",
            `${no} · ${sp.id}${diff.length ? ` · ${diff.join(", ")}` : ""}`,
          );
        });
        say(
          diff.length
            ? `Does not match: ${diff.join(", ")}. Release is blocked until the lead resolves it.`
            : `${no} matches the paper. ${sp.id} can be released.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="How the check works"
        aside={
          <>
            <Recorded
              head={`Form ${no} · ${t.name}`}
              lines={[
                `Specimen ${sp.id}, typed in by ${sp.enteredBy}`,
                "Typed blind from the paper: the entry is not shown",
                "Any difference blocks release until the lead resolves it",
                byLine(me),
              ]}
            />
          </>
        }
      >
        <Inset>
          <span>
            Hold form <Code>{no}</Code> and type what it says.
          </span>
        </Inset>
        <TextField
          label="Hospital number on the form"
          value={typed.no ?? ""}
          onChange={(v) => set("no", v)}
          placeholder="SH-0000"
        />
        <div className="grid gap-3 @2xl:grid-cols-2">
          <TimeTyped
            label="Collected, on the form"
            value={typed.collected ?? ""}
            onChange={(v) => set("collected", v)}
          />
          <TimeTyped
            label="Received, on the form"
            value={typed.received ?? ""}
            onChange={(v) => set("received", v)}
          />
        </div>
        {parts
          .filter((p) => pairs.some((x) => x.key === p.id))
          .map((p) => (
            <div key={p.id} className="flex flex-col gap-1">
              <span className="text-cap text-tk-ink-2 font-medium">{p.name}, on the form</span>
              {p.choices ? (
                <Select
                  aria-label={p.name}
                  value={typed[p.id] ?? ""}
                  onChange={(e) => set(p.id, e.target.value)}
                >
                  <option value="">Choose what is written</option>
                  {p.choices.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              ) : (
                <LockedUnit
                  label={p.name}
                  unit={p.unit}
                  value={typed[p.id] ?? ""}
                  error={cellError(p, typed[p.id] ?? "")}
                  onChange={(v) => set(p.id, v.replace(/[^\d.]/g, ""))}
                />
              )}
            </div>
          ))}
      </DialogCols>
    </FormDialog>
  );
}

/* ─── The lead resolves a mismatch ────────────────────────────────────────────────────────────────── */

export function ResolveDialog({ no, onClose }: { no: string; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const f = s.forms.find((x) => x.no === no)!;
  const { sp, t, pairs } = pairsOf(s, f);
  const c = f.check!;
  const differ = pairs.filter((p) => c.diff.includes(p.name));
  const who = c.diff.includes("Hospital number");
  const [how, setHow] = useState<FixHow | "">("");
  const [note, setNote] = useState("");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Resolve the mismatch · form ${no}`}
      submit="Resolve"
      missing={
        !lead
          ? LEAD_ONLY
          : !how
            ? "Choose what the paper shows"
            : note.trim().length < 6
              ? "Say what you saw on the paper"
              : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.forms.find((y) => y.no === no)!;
          if (how === "withdraw") {
            d.specs = d.specs.filter((y) => y.id !== sp.id);
            x.state = "to_enter";
            x.spec = undefined;
            x.check = undefined;
          } else {
            if (how === "correct") {
              const y = d.specs.find((z) => z.id === sp.id)!;
              for (const p of differ) {
                const v = c.typed[p.key] ?? "";
                if (p.key === "collected") y.collected = v;
                else if (p.key === "received") y.received = v;
                else if (t.parts) y.parts = { ...(y.parts ?? {}), [p.key]: v };
                else y.value = v;
              }
              if (t.parts) y.value = y.parts?.[partsOf(t)[0]!.id] ?? y.value;
            }
            x.check = {
              ...c,
              state: "resolved",
              fix: { by: me, at: NOW.time, how: how as FixHow, note: note.trim() },
            };
          }
          log(
            d,
            me,
            "Downtime",
            "Resolved a paper mismatch",
            `${no} · ${sp.id} · ${FIX_WORD[how as FixHow]} · ${note.trim()}`,
          );
        });
        say(
          how === "withdraw"
            ? `${sp.id} withdrawn. ${no} waits in Enter paper forms again.`
            : `Resolved. ${sp.id} can go on to release.`,
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Form ${no} · ${sp.id} · ${t.name}`}
            lines={[
              how ? FIX_WORD[how] : "Not chosen",
              note.trim() && `Seen on the paper: ${note.trim()}`,
              how === "withdraw" && "The entry leaves the bench; the form waits to be typed again",
              how === "correct" && "The typed-in values change to the checked ones",
              byLine(me),
            ]}
          />
        }
      >
        <Group label="What differs">
          <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
            {differ.map((p) => (
              <li key={p.key} className="flex flex-col gap-0.5 py-1.5">
                <span className="text-ui text-tk-ink font-medium">{p.name}</span>
                <Change
                  label={`Typed in by ${sp.enteredBy} · checked by ${c.by}`}
                  from={p.entered}
                  to={c.typed[p.key] ?? ""}
                />
              </li>
            ))}
          </ul>
        </Group>
        <ChipPick<FixHow>
          label="Look at the paper form itself. It shows"
          value={how}
          onChange={setHow}
          options={(Object.keys(FIX_WORD) as FixHow[]).map((k) => ({
            value: k,
            label: FIX_WORD[k],
            disabledReason:
              k === "correct" && who
                ? "A different hospital number cannot be corrected here: withdraw and type the form again"
                : undefined,
          }))}
        />
        <TextField label="What you saw on the paper" value={note} onChange={setNote} rows={2} />
      </DialogCols>
    </FormDialog>
  );
}

/* ─── Edit a continuity plan ──────────────────────────────────────────────────────────────────────── */

export function PlanDialog({ scenario, onClose }: { scenario: Scenario; onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const pl = s.dt.plans.find((p) => p.scenario === scenario)!;
  const [steps, setSteps] = useState<PlanStep[]>(pl.steps);
  const [contacts, setContacts] = useState<PlanContact[]>(pl.contacts);
  const [n, setN] = useState(0);
  const badStep = steps.findIndex((x) => x.text.trim().length < 4);
  const badContact = contacts.findIndex((x) => !x.name.trim() || !x.reach.trim());
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`${SCENARIO_DOWN[scenario]} plan`}
      submit="Save the plan"
      missing={
        !lead
          ? LEAD_ONLY
          : !steps.length
            ? "Add a step"
            : badStep >= 0
              ? `Write step ${badStep + 1}`
              : !contacts.length
                ? "Add a contact"
                : badContact >= 0
                  ? `Give contact ${badContact + 1} a name and how to reach them`
                  : undefined
      }
      onSubmit={() => {
        mut((d) => {
          const x = d.dt.plans.find((p) => p.scenario === scenario)!;
          x.steps = steps.map((st) => ({ ...st, text: st.text.trim() }));
          x.contacts = contacts.map((ct) => ({
            ...ct,
            name: ct.name.trim(),
            role: ct.role.trim(),
            reach: ct.reach.trim(),
          }));
          x.edited = { at: NOW.day, by: me };
          log(
            d,
            me,
            "Downtime",
            "Edited a continuity plan",
            `${SCENARIO_DOWN[scenario]} · ${steps.length} steps`,
          );
        });
        say("Plan saved.");
        onClose();
      }}
    >
      <Group label="Steps, in order, each with its owner">
        <ol className="m-0 flex list-none flex-col gap-3 p-0">
          {steps.map((st, i) => (
            <li
              key={st.id}
              className="grid items-end gap-2 @2xl:grid-cols-[minmax(0,1fr)_14rem_auto]"
            >
              <TextField
                label={`Step ${i + 1}`}
                value={st.text}
                onChange={(v) =>
                  setSteps(steps.map((x) => (x.id === st.id ? { ...x, text: v } : x)))
                }
              />
              <PickField
                label="Owner"
                value={st.owner}
                onChange={(v) =>
                  setSteps(steps.map((x) => (x.id === st.id ? { ...x, owner: v } : x)))
                }
                options={OWNERS.map((o) => ({ value: o, label: o }))}
              />
              <Button
                size="s"
                tone="ghost"
                aria-label={`Remove step ${i + 1}`}
                icon={<Trash2Icon {...ICON} className="size-4" />}
                onClick={() => setSteps(steps.filter((x) => x.id !== st.id))}
              >
                Remove
              </Button>
            </li>
          ))}
        </ol>
        <span>
          <Button
            size="s"
            icon={<PlusIcon {...ICON} className="size-4" />}
            onClick={() => {
              setN(n + 1);
              setSteps([...steps, { id: `${scenario}-new-${n}`, text: "", owner: OWNERS[2] }]);
            }}
          >
            Add a step
          </Button>
        </span>
      </Group>
      <Group label="Contacts">
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {contacts.map((ct, i) => {
            const put = (k: keyof PlanContact, v: string) =>
              setContacts(contacts.map((x) => (x.id === ct.id ? { ...x, [k]: v } : x)));
            return (
              <li
                key={ct.id}
                className="grid items-end gap-2 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_auto]"
              >
                <TextField
                  label={`Contact ${i + 1}`}
                  value={ct.name}
                  onChange={(v) => put("name", v)}
                />
                <TextField label="For" value={ct.role} onChange={(v) => put("role", v)} />
                <TextField
                  label="How to reach"
                  value={ct.reach}
                  onChange={(v) => put("reach", v)}
                />
                <Button
                  size="s"
                  tone="ghost"
                  aria-label={`Remove contact ${i + 1}`}
                  icon={<Trash2Icon {...ICON} className="size-4" />}
                  onClick={() => setContacts(contacts.filter((x) => x.id !== ct.id))}
                >
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
        <span>
          <Button
            size="s"
            icon={<PlusIcon {...ICON} className="size-4" />}
            onClick={() => {
              setN(n + 1);
              setContacts([...contacts, { id: `c-new-${n}`, name: "", role: "", reach: "" }]);
            }}
          >
            Add a contact
          </Button>
        </span>
      </Group>
    </FormDialog>
  );
}

/* ─── Check the kit ───────────────────────────────────────────────────────────────────────────────── */

export function KitDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const k = s.dt.kit;
  const [state, setState] = useState<Record<string, "ok" | "missing" | "">>(
    Object.fromEntries(k.items.map((i) => [i.id, ""])),
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const left = k.items.find((i) => !state[i.id]);
  const missing = k.items.filter((i) => state[i.id] === "missing");
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Check the downtime kit"
      submit="Record the check"
      missing={left ? `Say whether ${left.name.toLowerCase()} is in the kit` : undefined}
      onSubmit={() => {
        mut((d) => {
          for (const it of d.dt.kit.items) {
            it.ok = state[it.id] === "ok";
            it.note = notes[it.id]?.trim() || undefined;
          }
          d.dt.kit.checked = { at: NOW.day, by: me };
          d.dt.kit.history.unshift({ at: NOW.day, by: me, missing: missing.map((i) => i.name) });
          log(
            d,
            me,
            "Downtime",
            "Checked the downtime kit",
            missing.length
              ? `Missing: ${missing.map((i) => i.name).join(", ")}`
              : "Nothing missing",
          );
        });
        say(
          missing.length
            ? `Kit checked: ${plural(missing.length, "item")} missing.`
            : "Kit checked: complete.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <Recorded
            head={`Kit check · ${NOW.day}`}
            lines={[
              missing.length
                ? `Missing: ${missing.map((i) => i.name).join(", ")}`
                : left
                  ? "Not finished"
                  : "Nothing missing",
              k.checked && `Last checked ${k.checked.at} by ${k.checked.by}`,
              byLine(me),
            ]}
          />
        }
      >
        {k.items.map((i) => (
          <div key={i.id} className="flex flex-col gap-1.5">
            <ChipPick<"ok" | "missing">
              label={`${i.name} · ${i.where}`}
              value={state[i.id] ?? ""}
              onChange={(v) => setState({ ...state, [i.id]: v })}
              options={[
                { value: "ok", label: "In the kit" },
                { value: "missing", label: "Missing" },
              ]}
            />
            {state[i.id] === "missing" ? (
              <TextField
                label="What is missing"
                optional
                value={notes[i.id] ?? ""}
                onChange={(v) => setNotes({ ...notes, [i.id]: v })}
              />
            ) : null}
          </div>
        ))}
      </DialogCols>
    </FormDialog>
  );
}
