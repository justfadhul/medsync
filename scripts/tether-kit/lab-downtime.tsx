/**
 * Downtime (live: /lab/downtime), one task at a time as the lab canvas draws it. Enter paper forms: the forms
 * from the last downtime on the left, the chosen form on the right in three steps (find the patient and order,
 * type the results, check against the paper). The patient is matched from the number written on the form, never
 * created; the form's own times are kept so turnaround and the HMIS counts stay right. Then: record a downtime
 * (quick start times, causes as chips, "Still down"), the numbered blank forms in stock with "Print more", the
 * downtime periods and drills.
 */
import type { DowntimePeriod, PaperForm } from "./lab-data";
import { useState } from "react";
import { PrinterIcon, WifiOffIcon } from "lucide-react";

import {
  Banner,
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
import { log, NOW, PTS, test, useLab } from "./lab-data";
import { byLine, ChipsMulti, opts, Recorded } from "./lab-parts";
import { partError, partsOf } from "./lab-workspace";

type DtView = "enter" | "record" | "forms" | "drills";
const FORM_TAG: Record<PaperForm["state"], "todo" | "done" | undefined> = {
  reserved: undefined,
  to_enter: "todo",
  entered: "done",
  voided: undefined,
};
const FORM_WORD: Record<PaperForm["state"], string> = {
  reserved: "Blank, in stock",
  to_enter: "To enter",
  entered: "Entered",
  voided: "Void",
};
export const CAUSE_WORD: Record<NonNullable<DowntimePeriod["cause"]>, string> = {
  network: "Network",
  power: "Power",
  tether: "Tether",
  other: "Other",
};
/** "Thursday 10 December, 09:10" → "Thu 10 Dec". */
const shortDay = (when: string) => {
  const [day] = when.split(",");
  const [wd, d, m] = (day ?? "").split(" ");
  return `${wd?.slice(0, 3) ?? ""} ${d ?? ""} ${m?.slice(0, 3) ?? ""}`.trim();
};
const clock = (when: string) => when.split(", ")[1] ?? when;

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
    say(`${f.no} entered. It waits in To verify, marked from paper, with the form's times.`);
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
  const { s, mut, say, me, setAsk, view, setView } = useLab();
  const [v, openNo] = view("downtime", "enter").split("|") as [DtView, string?];
  const current = s.downtime.find((p) => p.to === null);
  const last = s.downtime.find((p) => p.to !== null);
  const used = s.forms.filter((f) => f.period && f.period === last?.id);
  const toEnter = s.forms.filter((f) => f.state === "to_enter");
  const blank = s.forms.filter((f) => f.state === "reserved");
  const chosen =
    s.forms.find((f) => f.no === openNo && f.state === "to_enter") ?? toEnter[0] ?? undefined;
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
          Since {clock(current.from)}: {current.why}. Work on the numbered paper forms.
        </Banner>
      ) : null}
      <Views
        label="Downtime views"
        value={v}
        onChange={(x) => setView("downtime", x)}
        tabs={[
          { value: "enter", label: "Enter paper forms", count: toEnter.length },
          { value: "record", label: "Downtimes" },
          { value: "forms", label: "Blank forms", count: blank.length },
          { value: "drills", label: "Drills" },
        ]}
      />
      {v === "enter" ? (
        <>
          {last ? (
            <span className="text-cap text-tk-ink-3 -mt-2">
              Last downtime: {shortDay(last.from)}, {clock(last.from)}–{clock(last.to!)},{" "}
              {last.cause ? CAUSE_WORD[last.cause].toLowerCase() : last.why} ·{" "}
              {toEnter.length
                ? `${toEnter.length} form${toEnter.length === 1 ? "" : "s"} not yet entered`
                : "every form entered"}
            </span>
          ) : null}
          <div className="grid items-start gap-3 @4xl:grid-cols-[17rem_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-3">
              <section aria-label="Forms from that downtime" className={CARD}>
                <h3 className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line m-0 border-b px-3 py-1.5 font-medium">
                  Forms from that downtime{" "}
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
                    <Button size="s" onClick={() => setAsk({ kind: "period" })}>
                      Record a downtime
                    </Button>
                  }
                />
              </div>
            )}
          </div>
        </>
      ) : v === "record" ? (
        <Related
          rows={s.downtime.map((p) => ({
            key: p.id,
            title: (
              <span className="flex flex-wrap items-center gap-2">
                <Code>{p.id}</Code> {p.cause ? CAUSE_WORD[p.cause] : null} · {p.why}
                {p.to === null ? <Tag state="doing">Now</Tag> : null}
              </span>
            ),
            note: `${p.from} to ${p.to ?? "now"} · recorded by ${p.by}`,
          }))}
          empty="No downtime recorded."
        />
      ) : v === "forms" ? (
        <>
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-ui text-tk-ink-2 flex-1">
              {blank.length} numbered forms printed and unused. Each number is used once.
            </span>
            <Button
              size="s"
              icon={<PrinterIcon {...ICON} className="size-4" />}
              onClick={() => setAsk({ kind: "forms" })}
            >
              Print more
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
              note: f.spec
                ? `Specimen ${f.spec}`
                : f.test
                  ? `${test(f.test).name} · used in ${f.period}`
                  : undefined,
            }))}
            empty="No forms printed."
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
            rows={s.drills.map((d) => ({
              key: d.id,
              title: `${d.at} · ${d.by}`,
              note: [
                d.scenario && (d.scenario === "Other" ? "Something else" : `${d.scenario} down`),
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

type Cause = NonNullable<DowntimePeriod["cause"]>;
function PeriodDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [cause, setCause] = useState<Cause | "">("");
  const [why, setWhy] = useState("");
  const [from, setFrom] = useState("");
  const [still, setStill] = useState<"still" | "ended">("still");
  const [to, setTo] = useState("");
  const f = parseTime(from);
  const t = parseTime(to);
  const ends =
    still === "ended" && f && t && minsOf(t)! < minsOf(f)!
      ? `Ends before it started (${f})`
      : undefined;
  const open = s.downtime.find((p) => p.to === null);
  const blank = s.forms.filter((x) => x.state === "reserved").length;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Record a downtime"
      description="When the system or the network went down, and why. Leave it open while it is down."
      submit={still === "still" ? "Start the downtime" : "Record the downtime"}
      missing={
        open
          ? `${open.id} is still open: end it first`
          : !f
            ? "Add when it started"
            : still === "ended" && !t
              ? "Add when it ended"
              : (ends ??
                (!cause
                  ? "Choose the cause"
                  : cause === "other" && why.trim().length < 4
                    ? "Say what the cause was"
                    : undefined))
      }
      onSubmit={() => {
        mut((d) => {
          d.seq += 1;
          d.downtime.unshift({
            id: `DT-${String(d.seq).padStart(2, "0")}`,
            from: `${NOW.day}, ${f}`,
            to: still === "still" ? null : `${NOW.day}, ${t}`,
            why: why.trim() || `${CAUSE_WORD[cause as Cause]} down`,
            cause: cause as Cause,
            by: me,
          });
          log(
            d,
            me,
            "Downtime",
            "Recorded a downtime",
            `${f}${still === "still" ? " to now" : ` to ${t}`} · ${CAUSE_WORD[cause as Cause]}`,
          );
        });
        say(
          still === "still" ? "Downtime open. Use the numbered paper forms." : "Downtime recorded.",
        );
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head="Downtime"
              lines={[
                `${NOW.day}, ${f ?? "…"} to ${still === "still" ? "now (still down)" : (t ?? "…")}`,
                cause ? CAUSE_WORD[cause] : "Cause not chosen",
                why.trim(),
                still === "still" && `${blank} blank forms in stock for the bench`,
                byLine(me),
              ]}
            />
            <Side label="Recent downtimes">
              <Related
                empty="None recorded."
                rows={s.downtime.slice(0, 3).map((p) => ({
                  key: p.id,
                  title: `${p.from} to ${p.to ?? "now"}`,
                  note: `${p.cause ? CAUSE_WORD[p.cause] : "Cause not recorded"} · ${p.why} · ${p.by}`,
                }))}
              />
            </Side>
          </>
        }
      >
        <TimeTyped
          label="Started"
          day="Today"
          value={from}
          onChange={setFrom}
          picks={quickTimes(NOW.time)}
        />
        <ChipPick
          label="Ended"
          value={still}
          onChange={setStill}
          options={[
            { value: "still", label: "Still down" },
            { value: "ended", label: "It has ended" },
          ]}
          note={
            still === "still"
              ? "Leave it open while the system is down; end it when it returns."
              : undefined
          }
        />
        {still === "ended" ? (
          <TimeTyped
            label="Ended at"
            day="Today"
            value={to}
            onChange={setTo}
            error={ends}
            picks={quickTimes(NOW.time)}
          />
        ) : null}
        <ChipPick
          label="Cause"
          value={cause}
          onChange={setCause}
          options={(Object.keys(CAUSE_WORD) as Cause[]).map((k) => ({
            value: k,
            label: CAUSE_WORD[k],
          }))}
        />
        <TextField
          label={cause === "other" ? "What happened" : "Note"}
          optional={cause !== "other"}
          value={why}
          onChange={setWhy}
          rows={2}
        />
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

function DrillDialog({ onClose }: { onClose: () => void }) {
  const { s, mut, say, me } = useLab();
  const [scenario, setScenario] = useState<Cause | "">("");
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
      title="Record a drill"
      description="A practice downtime: what was practised, how long, and what went wrong."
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
            scenario: CAUSE_WORD[scenario as Cause],
            mins: Number(mins),
            gaps: gaps.includes("none") ? [] : gapWords,
          });
          log(
            d,
            me,
            "Downtime",
            "Recorded a drill",
            `${CAUSE_WORD[scenario as Cause]} · ${mins} min · ${gapWords.join(", ")}`,
          );
        });
        say("Drill recorded.");
        onClose();
      }}
    >
      <DialogCols
        asideLabel="What will be recorded"
        aside={
          <>
            <Recorded
              head={`Drill · ${scenario ? (scenario === "other" ? "something else" : `${CAUSE_WORD[scenario]} down`) : "…"}`}
              lines={[
                `${NOW.day} · ${mins ? `${mins} min on paper` : "…"}`,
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
        <ChipPick<Cause>
          label="What was practised"
          value={scenario}
          onChange={setScenario}
          options={(Object.keys(CAUSE_WORD) as Cause[]).map((k) => ({
            value: k,
            label: k === "other" ? "Something else" : `${CAUSE_WORD[k]} down`,
          }))}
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
  return null;
}
