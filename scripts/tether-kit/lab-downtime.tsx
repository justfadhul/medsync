/**
 * Downtime (live: /lab/downtime), one task at a time as the lab canvas draws it. Enter paper forms: the forms
 * from downtimes not yet closed on the left, the chosen form on the right in three steps (find the patient and
 * order, type the results, check against the paper). The patient is matched from the number written on the form,
 * never created; the form's own times are kept so turnaround and the HMIS counts stay right. A second person then
 * checks each typed-in form against the paper before release. Then: the live downtime (declared by the lead, shown
 * on every page until ended, closed only with a summary), the downtime record, the numbered forms with missing
 * numbers flagged, the continuity plans, the kit, drills, and the simulated offline mode. The newer views and
 * dialogs are in lab-downtime-views.tsx and lab-downtime-dialogs.tsx.
 */
import type { PaperForm } from "./lab-data";
import type { Scenario } from "./lab-downtime-data";
import { useState } from "react";
import { PrinterIcon } from "lucide-react";

import {
  Button,
  Checkbox,
  Code,
  CountStepper,
  cx,
  FOCUS,
  ICON,
  NUM,
  Stepper,
  Tag,
} from "@/components/tether-kit";
import {
  ChipPick,
  Empty,
  LockedUnit,
  minsOf,
  parseTime,
  quickTimes,
  TimeTyped,
} from "./desk-fields";
import { FormDialog, Inset, PickField, TextField, Views } from "./desk-frame";
import { CARD, Change, DialogCols, PeekHead, Related, Side } from "./desk-parts";
import { LEAD_ONLY, log, NOW, PTS, test, useLab } from "./lab-data";
import { checksOpen, SCENARIO_DOWN, SCENARIOS } from "./lab-downtime-data";
import {
  CheckDialog,
  CloseDialog,
  DeclareDialog,
  EndDialog,
  KitDialog,
  PlanDialog,
  ResolveDialog,
  ReturnDialog,
} from "./lab-downtime-dialogs";
import { PrintFormsView } from "./lab-downtime-forms";
import {
  ChecksView,
  clockOf,
  FORM_STATE_WORD,
  KitView,
  LiveCard,
  OfflineView,
  PaperFormsView,
  periodName,
  PeriodsView,
  PlansView,
} from "./lab-downtime-views";
import { byLine, ChipsMulti, opts, Recorded } from "./lab-parts";
import { partError, partsOf } from "./lab-workspace";

type DtView =
  | "enter"
  | "checks"
  | "record"
  | "forms"
  | "print"
  | "plans"
  | "kit"
  | "drills"
  | "offline";
const FORM_TAG: Record<PaperForm["state"], "todo" | "done" | undefined> = {
  reserved: undefined,
  issued: undefined,
  to_enter: "todo",
  entered: "done",
  voided: undefined,
};
const FORM_WORD = FORM_STATE_WORD;
/** "Thursday 10 December, 09:10" → "Thu 10 Dec". */
const shortDay = (when: string) => {
  const [day] = when.split(",");
  const [wd, d, m] = (day ?? "").split(" ");
  return `${wd?.slice(0, 3) ?? ""} ${d ?? ""} ${m?.slice(0, 3) ?? ""}`.trim();
};
const clock = clockOf;

/* ─── One form, three steps ───────────────────────────────────────────────────────────────────────── */

function FormEntry({ f, onDone }: { f: PaperForm; onDone: () => void }) {
  const { s, mut, say, me } = useLab();
  const period = s.downtime.find((p) => p.id === f.period);
  const day = period ? shortDay(period.from) : NOW.day;
  const t = f.test ? test(f.test) : undefined;
  const ps = t ? partsOf(t) : [];
  const [step, setStep] = useState(0);
  const [no, setNo] = useState(f.written?.no ?? "");
  const [other, setOther] = useState("");
  const [use, setUse] = useState(false);
  const [times, setTimes] = useState({
    collected: f.written?.collected ?? "",
    received: f.written?.received ?? "",
    released: f.written?.released ?? "",
  });
  const [vals, setVals] = useState<Record<string, string>>({});
  const [same, setSame] = useState(false);
  const typed = no.trim().toUpperCase();
  const found = Object.entries(PTS).find(([, p]) => p.no === typed);
  const ptId = other || found?.[0];
  const pt = ptId ? PTS[ptId] : undefined;
  const c = parseTime(times.collected);
  const r = parseTime(times.received);
  const rel = parseTime(times.released);
  const recErr =
    c && r && minsOf(r)! < minsOf(c)! ? `Received before it was collected (${c})` : undefined;
  const relErr =
    r && rel && minsOf(rel)! < minsOf(r)! ? `Released before it was received (${r})` : undefined;
  const stepOne = !pt
    ? "Find the patient first"
    : !use
      ? "Say this is the right patient and order"
      : !c || !r || !rel
        ? "Type the three times from the form"
        : (recErr ?? relErr);
  const gap = ps.find((p) => !(vals[p.id] ?? "").trim() || partError(p.dp, vals[p.id]!));
  const enter = () => {
    mut((d) => {
      d.seq += 1;
      const id = `LB-${4200 + d.seq}`;
      const head = ps[0]!;
      d.specs.unshift({
        id,
        pt: ptId!,
        test: t!.id,
        from: "From a paper form",
        collected: c!,
        received: r!,
        receivedBy: me,
        stage: "verify",
        value: vals[head.id]!.trim(),
        parts: t!.parts ? Object.fromEntries(ps.map((p) => [p.id, vals[p.id]!.trim()])) : undefined,
        enteredBy: me,
        entered: NOW.time,
        downtimeForm: f.no,
        waited: Math.max(0, (minsOf(rel) ?? 0) - (minsOf(r) ?? 0)),
      });
      const x = d.forms.find((y) => y.no === f.no)!;
      x.state = "entered";
      x.spec = id;
      log(d, me, "Downtime", "Entered a paper form", `${f.no} · ${id} · ${t!.name} · ${pt!.no}`);
    });
    say(`${f.no} entered. A second person checks it against the paper before release.`);
    onDone();
  };
  return (
    <section aria-label={`Form ${f.no}`} className={cx(CARD, "flex min-w-0 flex-col gap-4 p-4")}>
      <span className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-head text-tk-ink m-0 font-semibold">
          Form <Code>{f.no}</Code> · {t?.name ?? "No test written"}
        </h2>
        <span className="text-cap text-tk-ink-3">
          Step {step + 1} of 3 · {["find the patient", "type the results", "check"][step]}
        </span>
      </span>
      <Stepper
        label="Paper entry"
        steps={[
          { id: "p", label: "Patient and times", state: step === 0 ? "current" : "done" },
          { id: "r", label: "Results", state: step === 1 ? "current" : step > 1 ? "done" : "todo" },
          { id: "c", label: "Check", state: step === 2 ? "current" : "todo" },
        ]}
      />
      {step === 0 ? (
        <>
          <div className="grid gap-3 @2xl:grid-cols-2">
            <TextField
              label="Hospital number written on the form"
              value={no}
              onChange={(v) => {
                setNo(v);
                setUse(false);
                setOther("");
              }}
              placeholder="SH-0000"
            />
            <PickField
              label="Or the patient's name"
              hint="When the number is missing or does not match"
              value={other}
              onChange={(v) => {
                setOther(v);
                setUse(false);
              }}
              placeholder="Search by name"
              options={Object.entries(PTS).map(([id, p]) => ({
                value: id,
                label: `${p.name} · ${p.no} · ${p.age}`,
              }))}
            />
          </div>
          {pt ? (
            <Inset>
              <span className="font-medium">
                {pt.name} · {pt.no}
              </span>
              <span className="text-cap text-tk-ink-2">
                {pt.sex} · {pt.age} · had {t ? t.name.toLowerCase() : "a test"} ordered on {day},
                before the downtime.
              </span>
              <span className="flex flex-wrap gap-1.5 pt-1">
                <Button
                  size="s"
                  tone={use ? "secondary" : "primary"}
                  aria-pressed={use}
                  onClick={() => setUse(true)}
                >
                  {use ? "This patient and order" : "Use this patient and order"}
                </Button>
                <Button
                  size="s"
                  tone="ghost"
                  onClick={() => {
                    setUse(false);
                    setOther("");
                    setNo("");
                  }}
                >
                  Not this patient
                </Button>
              </span>
            </Inset>
          ) : typed ? (
            <span className="text-cap text-tk-ink font-medium">
              No patient has the number {typed}. Check the form, or search by name. A patient is
              never created from a paper form.
            </span>
          ) : null}
          <div className="grid gap-3 @2xl:grid-cols-3">
            <TimeTyped
              label="Collected, from the form"
              day={day}
              value={times.collected}
              onChange={(v) => setTimes({ ...times, collected: v })}
            />
            <TimeTyped
              label="Received"
              day={day}
              value={times.received}
              error={recErr}
              onChange={(v) => setTimes({ ...times, received: v })}
            />
            <TimeTyped
              label="Released on paper"
              day={day}
              value={times.released}
              error={relErr}
              onChange={(v) => setTimes({ ...times, released: v })}
            />
          </div>
          <span className="text-cap text-tk-ink-3">
            The form&rsquo;s own times are kept, so turnaround and HMIS counts stay right. The
            ranges and limits in force on {day} are applied.
          </span>
        </>
      ) : step === 1 ? (
        <div className="flex flex-col gap-3">
          {ps.map((p) => {
            const err = partError(p.dp, vals[p.id] ?? "");
            return (
              <div key={p.id} className="flex flex-col gap-1">
                <span className="text-cap text-tk-ink-2 font-medium">{p.name}</span>
                <LockedUnit
                  label={p.name}
                  unit={p.unit}
                  value={vals[p.id] ?? ""}
                  error={err}
                  onChange={(v) => setVals({ ...vals, [p.id]: v.replace(/[^\d.]/g, "") })}
                />
                <span className={cx("text-cap", err ? "text-tk-ink font-medium" : "text-tk-ink-3")}>
                  {err ?? `As written on the form. Unit fixed by the test (catalogue sample).`}
                </span>
              </div>
            );
          })}
        </div>
      ) : (
        <DialogCols
          asideLabel="What will be recorded"
          aside={
            <Recorded
              head={`${t!.name} · from paper ${f.no}`}
              lines={[
                `${pt!.name} · ${pt!.no}`,
                ...ps.map((p) => `${p.name} ${vals[p.id]} ${p.unit}`),
                `Collected ${c}, received ${r}, released on paper ${rel} (${day})`,
                "Goes to To verify, marked “from paper”",
                "A second person checks it against the paper before release",
                byLine(me),
              ]}
            />
          }
        >
          <Checkbox
            label="Read back against the paper: patient, test, times and every value match"
            checked={same}
            onChange={(e) => setSame(e.target.checked)}
          />
        </DialogCols>
      )}
      <span className="border-tk-line flex flex-wrap items-center justify-end gap-1.5 border-t pt-3">
        {step > 0 ? (
          <Button size="s" tone="ghost" onClick={() => setStep(step - 1)}>
            Back
          </Button>
        ) : (
          <Button size="s" tone="ghost" onClick={onDone}>
            Skip this form
          </Button>
        )}
        {step === 0 ? (
          <Button size="s" tone="primary" disabledReason={stepOne} onClick={() => setStep(1)}>
            Continue to results
          </Button>
        ) : step === 1 ? (
          <Button
            size="s"
            tone="primary"
            disabledReason={gap ? `Type ${gap.name} as written` : undefined}
            onClick={() => setStep(2)}
          >
            Continue to the check
          </Button>
        ) : (
          <Button
            size="s"
            tone="primary"
            disabledReason={same ? undefined : "Read it back against the paper first"}
            onClick={enter}
          >
            Enter it
          </Button>
        )}
      </span>
    </section>
  );
}

/* ─── The page ────────────────────────────────────────────────────────────────────────────────────── */

export function DowntimePage() {
  const { s, setAsk, view, setView, lead } = useLab();
  const [v, openNo] = view("downtime", "enter").split("|") as [DtView, string?];
  const last = s.downtime.find((p) => p.to !== null);
  const closed = new Set(s.downtime.filter((p) => p.closing).map((p) => p.id));
  const used = s.forms.filter(
    (f) =>
      f.period &&
      !closed.has(f.period) &&
      (f.state === "to_enter" || f.state === "entered" || f.state === "voided"),
  );
  const missingN = s.downtime
    .filter((p) => p.to !== null && !p.closing)
    .reduce(
      (n, p) => n + s.forms.filter((f) => f.period === p.id && f.state === "issued").length,
      0,
    );
  const toEnter = s.forms.filter((f) => f.state === "to_enter");
  const blank = s.forms.filter((f) => f.state === "reserved");
  const chosen =
    s.forms.find((f) => f.no === openNo && f.state === "to_enter") ?? toEnter[0] ?? undefined;
  return (
    <>
      <LiveCard />
      <Views
        label="Downtime views"
        value={v}
        onChange={(x) => setView("downtime", x)}
        tabs={[
          { value: "enter", label: "Enter paper forms", count: toEnter.length },
          { value: "checks", label: "Second check", count: checksOpen(s).length },
          { value: "record", label: "Downtimes" },
          { value: "forms", label: "Paper forms", count: missingN || undefined },
          { value: "print", label: "Print forms" },
          { value: "plans", label: "Plans" },
          { value: "kit", label: "Kit" },
          { value: "drills", label: "Drills" },
          { value: "offline", label: "Offline" },
        ]}
      />
      {v === "enter" ? (
        <>
          {last ? (
            <span className="text-cap text-tk-ink-3 -mt-2">
              Last downtime: {shortDay(last.from)}, {clock(last.from)}–{clock(last.to!)},{" "}
              {periodName(last).toLowerCase()} ·{" "}
              {toEnter.length
                ? `${toEnter.length} form${toEnter.length === 1 ? "" : "s"} not yet entered`
                : "every form entered"}
            </span>
          ) : null}
          <div className="grid items-start gap-3 @4xl:grid-cols-[17rem_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-3">
              <section aria-label="Forms from open downtimes" className={CARD}>
                <h3 className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line m-0 border-b px-3 py-1.5 font-medium">
                  Forms from open downtimes{" "}
                  <span className={cx("text-tk-ink", NUM)}>
                    {used.filter((f) => f.state === "to_enter").length} of {used.length}
                  </span>{" "}
                  to enter
                </h3>
                <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
                  {used.map((f) => {
                    const on = f.no === chosen?.no;
                    const open = f.state === "to_enter";
                    return (
                      <li key={f.no}>
                        <button
                          type="button"
                          aria-current={on || undefined}
                          aria-disabled={open ? undefined : true}
                          title={open ? undefined : `${FORM_WORD[f.state]}: nothing to type`}
                          onClick={() => open && setView("downtime", `enter|${f.no}`)}
                          className={cx(
                            "ease-tk flex w-full items-center gap-2 px-3 py-2 text-left transition-colors duration-100 motion-reduce:transition-none",
                            on ? "bg-tk-accent-tint" : open ? "hover:bg-tk-hover" : "",
                            FOCUS,
                          )}
                        >
                          <span className="flex min-w-0 flex-1 flex-col">
                            <Code>{f.no}</Code>
                            <span className="text-cap text-tk-ink-3">
                              {f.test ? test(f.test).name : "Spoilt, not used"}
                            </span>
                          </span>
                          <Tag state={FORM_TAG[f.state]}>{FORM_WORD[f.state]}</Tag>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
              <section className={cx(CARD, "flex flex-col gap-1.5 p-3")}>
                <PeekHead>Blank forms in stock</PeekHead>
                <span className="text-ui text-tk-ink">
                  <span className={cx("font-semibold", NUM)}>{blank.length}</span> numbered forms
                  printed and unused
                </span>
                <span>
                  <Button
                    size="s"
                    icon={<PrinterIcon {...ICON} className="size-4" />}
                    onClick={() => setAsk({ kind: "forms" })}
                  >
                    Print more
                  </Button>
                </span>
              </section>
            </div>
            {chosen ? (
              <FormEntry
                key={chosen.no}
                f={chosen}
                onDone={() => {
                  const next = toEnter.find((f) => f.no !== chosen.no);
                  setView("downtime", next ? `enter|${next.no}` : "enter");
                }}
              />
            ) : (
              <div className={CARD}>
                <Empty
                  title="Every paper form is entered"
                  why="Forms used during a downtime wait here until someone types them in. The next downtime's forms come from the blank stock."
                  action={
                    <Button
                      size="s"
                      disabledReason={lead ? undefined : LEAD_ONLY}
                      onClick={() => setAsk({ kind: "dt", act: "declare" })}
                    >
                      Declare a downtime
                    </Button>
                  }
                />
              </div>
            )}
          </div>
        </>
      ) : v === "checks" ? (
        <ChecksView />
      ) : v === "record" ? (
        <PeriodsView />
      ) : v === "forms" ? (
        <PaperFormsView />
      ) : v === "print" ? (
        <PrintFormsView open={openNo} />
      ) : v === "plans" ? (
        <PlansView focus={openNo} />
      ) : v === "kit" ? (
        <KitView />
      ) : v === "offline" ? (
        <OfflineView />
      ) : (
        <>
          <span>
            <Button size="s" onClick={() => setAsk({ kind: "drill" })}>
              Record a drill
            </Button>
          </span>
          <Related
            rows={s.drills.map((d) => ({
              key: d.id,
              title: `${d.at} · ${d.by}`,
              note: [
                d.scenario,
                d.mins && `${d.mins} min on paper`,
                d.gaps?.length ? `went wrong: ${d.gaps.join(", ")}` : null,
                d.note,
              ]
                .filter(Boolean)
                .join(" · "),
            }))}
            empty="No drill yet. A drill every quarter keeps the paper routine fresh."
          />
        </>
      )}
    </>
  );
}

/* ─── Dialogs ─────────────────────────────────────────────────────────────────────────────────────── */

/** A downtime already over, recorded after the event (a live one is declared). */
function PeriodDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me, lead } = useLab();
  const [sc, setSc] = useState<Scenario | "">("");
  const [why, setWhy] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const f = parseTime(from);
  const t = parseTime(to);
  const ends = f && t && minsOf(t)! < minsOf(f)! ? `Ends before it started (${f})` : undefined;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record a past downtime"
      submit="Record the downtime"
      missing={
        !lead
          ? LEAD_ONLY
          : !f
            ? "Add when it started"
            : !t
              ? "Add when it ended"
              : (ends ??
                (!sc ? "Choose the scenario" : why.trim().length < 4 ? "Say why" : undefined))
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.downtime.unshift({
            id: `DT-${String(d.seq).padStart(2, "0")}`,
            from: `${NOW.day}, ${f}`,
            to: `${NOW.day}, ${t}`,
            why: why.trim(),
            scenario: sc as Scenario,
            by: me,
          });
          log(
            d,
            me,
            "Downtime",
            "Recorded a past downtime",
            `${f} to ${t} · ${SCENARIO_DOWN[sc as Scenario]}`,
          );
        });
        say("Downtime recorded. Close it with a summary once its paper is cleared.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={sc ? `Downtime · ${SCENARIO_DOWN[sc]}` : "Downtime"}
              lines={[`${NOW.day}, ${f ?? "…"} to ${t ?? "…"}`, why.trim(), byLine(me)]}
            />
            <Side label="Recent downtimes">
              <Related
                empty="None recorded."
                rows={s.downtime.slice(0, 3).map((p) => ({
                  key: p.id,
                  title: `${p.from} to ${p.to ?? "now"}`,
                  note: `${periodName(p)} · ${p.by}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <div className="grid gap-3 @2xl:grid-cols-2">
          <TimeTyped
            label="Started"
            day="Today"
            value={from}
            onChange={setFrom}
            picks={quickTimes(NOW.time)}
          />
          <TimeTyped
            label="Ended"
            day="Today"
            value={to}
            onChange={setTo}
            error={ends}
            picks={quickTimes(NOW.time)}
          />
        </div>
        <ChipPick<Scenario>
          label="Scenario"
          value={sc}
          onChange={setSc}
          options={SCENARIOS.map((k) => ({ value: k, label: SCENARIO_DOWN[k] }))}
        />
        <TextField label="Why" value={why} onChange={setWhy} rows={2} />
      </DialogCols>
    </FormDialog>
  );
}

function FormsDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [n, setN] = useState(10);
  const last = Math.max(...s.forms.map((f) => Number(f.no.slice(3))));
  const nums = Array.from({ length: n }, (_, i) => `DF-${String(last + 1 + i).padStart(4, "0")}`);
  const blank = s.forms.filter((f) => f.state === "reserved").length;
  const toEnter = s.forms.filter((f) => f.state === "to_enter").length;
  const printed = s.prints.filter((p) => p.what.startsWith("Downtime forms")).slice(0, 3);
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Print blank forms"
      description="Numbered paper forms for the next downtime. Each number is used once."
      submit={`Print ${n}`}
      onSubmit={() => {
        mut((d) => {
          for (const no of nums) d.forms.push({ no, state: "reserved" });
          d.prints.unshift({
            at: `today ${NOW.time}`,
            what: `Downtime forms ${nums[0]} to ${nums.at(-1)}`,
            by: me,
          });
          log(d, me, "Downtime", "Printed blank forms", `${nums[0]} to ${nums.at(-1)}`);
        });
        say(`${n} forms printed and added to the stock.`);
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Printed · ${nums[0]} to ${nums.at(-1)}`}
              lines={[`${n} numbers, each used once`, "Kept in the downtime box", byLine(me)]}
            />
            <Change label="Blank forms in stock" from={blank} to={blank + n} />
            <Side label="Printed before">
              <Related
                empty="No print recorded."
                rows={printed.map((p, i) => ({
                  key: `${p.at}-${i}`,
                  title: p.what,
                  note: `${p.at} · ${p.by}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipPick
          label="Quick pick"
          value={[10, 25, 50].includes(n) ? (String(n) as "10" | "25" | "50") : ""}
          onChange={(v) => setN(Number(v))}
          options={[
            { value: "10", label: "10 forms" },
            { value: "25", label: "25 forms" },
            { value: "50", label: "50 forms" },
          ]}
        />
        <div className="flex flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">How many forms</span>
          <CountStepper label="How many forms" value={n} onChange={setN} min={1} max={50} />
          <span className="text-cap text-tk-ink-3">
            Numbers {nums[0]} to {nums.at(-1)}
          </span>
        </div>
        {toEnter ? (
          <span className="text-cap text-tk-ink-2">
            {toEnter} filled form{toEnter === 1 ? "" : "s"} still to type in.
          </span>
        ) : null}
      </DialogCols>
    </FormDialog>
  );
}

const GAP_WORD = {
  forms: "Forms hard to find",
  numbers: "Form numbers mixed up",
  phones: "Phone list out of date",
  entry: "Slow to type in after",
  none: "Nothing went wrong",
} as const;
type Gap = keyof typeof GAP_WORD;
const DRILL_MINS = ["30", "45", "60", "90"] as const;

function DrillDialog({ onClose, initial }: { onClose: () => void; initial?: Scenario }) {
  const { s, mut, say, me } = useLab();
  const [scenario, setScenario] = useState<Scenario | "">(initial ?? "");
  const [mins, setMins] = useState<(typeof DRILL_MINS)[number] | "">("");
  const [gaps, setGaps] = useState<Gap[]>([]);
  const [note, setNote] = useState("");
  const pickGaps = (g: Gap[]) =>
    setGaps(
      g.includes("none") && !gaps.includes("none")
        ? ["none"]
        : g.filter((x) => x !== "none" || g.length === 1),
    );
  const gapWords = gaps.map((g) => GAP_WORD[g].toLowerCase());
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={
        initial ? `Record a test · ${SCENARIO_DOWN[initial].toLowerCase()} plan` : "Record a drill"
      }
      submit="Record it"
      missing={
        !scenario
          ? "Choose what was practised"
          : !mins
            ? "Choose how long the paper routine ran"
            : !gaps.length
              ? "Say what went wrong, or that nothing did"
              : gaps.includes("none") || note.trim().length >= 6
                ? undefined
                : "Say what will change"
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.drills.unshift({
            id: `DR-${d.seq}`,
            at: NOW.day,
            by: me,
            note: note.trim() || "Nothing went wrong",
            scenario: SCENARIO_DOWN[scenario as Scenario],
            mins: Number(mins),
            gaps: gaps.includes("none") ? [] : gapWords,
          });
          const pl = d.dt.plans.find((p) => p.scenario === scenario);
          if (pl) pl.tested = { at: NOW.day, by: me };
          log(
            d,
            me,
            "Downtime",
            "Recorded a drill",
            `${SCENARIO_DOWN[scenario as Scenario]} · ${mins} min · ${gapWords.join(", ")}`,
          );
        });
        say("Drill recorded. The plan's last-tested date is today.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Drill · ${scenario ? SCENARIO_DOWN[scenario].toLowerCase() : "…"}`}
              lines={[
                `${NOW.day} · ${mins ? `${mins} min on paper` : "…"}`,
                scenario && `The ${SCENARIO_DOWN[scenario].toLowerCase()} plan: last tested today`,
                `Went wrong: ${gapWords.join(", ") || "…"}`,
                note.trim() && `Will change: ${note.trim()}`,
                byLine(me),
              ]}
            />
            <Side label={`Drills before · ${s.drills.length}`}>
              <Related
                empty="No drill yet."
                rows={s.drills.slice(0, 3).map((d) => ({
                  key: d.id,
                  title: `${d.at} · ${d.by}`,
                  note: d.note,
                }))}
              />
            </Side>
          </>
        }
      >
        <ChipPick<Scenario>
          label="What was practised"
          value={scenario}
          onChange={setScenario}
          options={SCENARIOS.map((k) => ({ value: k, label: SCENARIO_DOWN[k] }))}
        />
        <ChipPick
          label="Paper routine ran for"
          value={mins}
          onChange={setMins}
          options={DRILL_MINS.map((m) => ({ value: m, label: `${m} min` }))}
        />
        <ChipsMulti<Gap>
          label="What went wrong"
          value={gaps}
          onChange={pickGaps}
          options={opts(GAP_WORD)}
        />
        <TextField
          label="What will change"
          optional={gaps.includes("none")}
          value={note}
          onChange={setNote}
          rows={2}
        />
      </DialogCols>
    </FormDialog>
  );
}

export function DowntimeDialogs() {
  const { ask, setAsk } = useLab();
  const close = () => setAsk(null);
  if (ask?.kind === "period") return <PeriodDialog onClose={close} />;
  if (ask?.kind === "forms") return <FormsDialog onClose={close} />;
  if (ask?.kind === "drill") return <DrillDialog onClose={close} />;
  if (ask?.kind !== "dt") return null;
  const id = ask.id ?? "";
  switch (ask.act) {
    case "declare":
      return <DeclareDialog onClose={close} />;
    case "end":
      return <EndDialog id={id} onClose={close} />;
    case "close":
      return <CloseDialog id={id} onClose={close} />;
    case "return":
      return <ReturnDialog onClose={close} />;
    case "check":
      return <CheckDialog no={id} onClose={close} />;
    case "resolve":
      return <ResolveDialog no={id} onClose={close} />;
    case "plan":
      return <PlanDialog scenario={id as Scenario} onClose={close} />;
    case "plantest":
      return <DrillDialog onClose={close} initial={id as Scenario} />;
    case "kit":
      return <KitDialog onClose={close} />;
    default:
      return null;
  }
}
