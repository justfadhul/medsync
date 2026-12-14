/**
 * The lab request form, drawn in the lab desk's own parts: the record dialog's two columns, with what the lab will
 * receive said back on the right. It reads the desk as it stands (lab-request-data.ts): the test menu, the tubes
 * and reception's checks from Ward orders, send-outs, microbiology's questions, the held-from-SMS rule, the
 * analysers, stock and downtime. A sent request joins Ward orders · Requests in the shape that page keeps.
 *
 * The lab desk opens it from Ward orders (walk-ins, outpatients, phoned or paper requests); the ward desk opens
 * it next to Prescribe, over a copy of the lab's sample start.
 */
import type { LabState } from "./lab-data";
import type { RoundId, WardOrder } from "./lab-orders-data";
import type { Paper } from "./lab-print";
import type {
  Answers,
  Collector,
  Draft,
  MenuTest,
  ReqCheck,
  ReqDx,
  ReqPatient,
  ReqSection,
  ReqUrgency,
  Tube,
} from "./lab-request-data";
import { useMemo, useState } from "react";
import { PrinterIcon, XIcon } from "lucide-react";

import {
  Banner,
  Button,
  ChipGroup,
  Code,
  ICON,
  IconButton,
  SearchField,
  Segments,
  StatusTag,
  Tag,
} from "@/components/tether-kit";
import { ChipPick } from "./desk-fields";
import { FormDialog, Inset, Line, Lines, PickField, Quiet, Sub, TextField } from "./desk-frame";
import { CARD, DialogCols, FilterChip, Side } from "./desk-parts";
import { log, NOW, PTS, useLab, WARDS } from "./lab-data";
import { fmtNo, formNo } from "./lab-downtime-data";
import { HOURS_WORD } from "./lab-menu-data";
import { NO_TUBE, ROUNDS, roundWord, WARD_TEAM } from "./lab-orders-data";
import { Recorded } from "./lab-parts";
import { PrintPreview } from "./lab-print";
import {
  akey,
  asked,
  cannotAsk,
  checksFor,
  COLLECTOR_WORD,
  isOffered,
  isTransfusion,
  menuTests,
  missingOf,
  ptDx,
  ptOf,
  QUICK,
  receptionChecks,
  REQ_SECTION_WORD,
  REQ_SECTIONS,
  REQ_URGENCY_WORD,
  routeOf,
  searchMenu,
  smsHeld,
  toOrder,
  tubePlan,
} from "./lab-request-data";
import { PrintCopy, RequestPaperForm } from "./lab-request-print";
import { seed } from "./lab-seed";

const SHOWN = 8;
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/* ─── The patient ─────────────────────────────────────────────────────────────────────────────────── */

function PatientInset({ p }: { p: ReqPatient }) {
  return (
    <Inset>
      <span className="font-medium">{p.name}</span>
      <span className="text-cap text-tk-ink-2">
        {p.no ?? "Patient number not given"} · {p.age} · {p.sex}
      </span>
    </Inset>
  );
}

/* ─── Choosing tests ──────────────────────────────────────────────────────────────────────────────── */

function TestRow({
  t,
  on,
  onToggle,
  onTransfusion,
}: {
  t: MenuTest;
  on: boolean;
  onToggle: () => void;
  onTransfusion?: () => void;
}) {
  const no = cannotAsk(t);
  const tx = isTransfusion(t) && isOffered(t);
  return (
    <Line
      title={t.name}
      note={`${t.specimen} · ${t.tube || NO_TUBE}`}
      tags={
        <>
          <Tag>{REQ_SECTION_WORD[t.section]}</Tag>
          {t.section === "ref" ? <Tag>Send-out</Tag> : null}
          {!isOffered(t) ? <Tag>Not on the menu</Tag> : null}
          {t.entry?.hours && t.entry.hours !== "24h" ? (
            <Tag>{HOURS_WORD[t.entry.hours]}</Tag>
          ) : null}
        </>
      }
      action={
        tx && onTransfusion ? (
          <Button size="s" onClick={onTransfusion}>
            Transfusion request
          </Button>
        ) : (
          <Button
            size="s"
            tone={on ? "secondary" : "primary"}
            disabledReason={no ?? undefined}
            onClick={onToggle}
            aria-label={`${on ? "Remove" : "Add"} ${t.name}`}
          >
            {on ? "Remove" : "Add"}
          </Button>
        )
      }
    />
  );
}

function TestPicker({
  lab,
  all,
  chosen,
  setChosen,
  onTransfusion,
}: {
  lab: LabState;
  all: MenuTest[];
  chosen: string[];
  setChosen: (ids: string[]) => void;
  onTransfusion?: () => void;
}) {
  const [q, setQ] = useState("");
  const [section, setSection] = useState<ReqSection | "">("");
  const offered = all.filter(isOffered);
  const quick = QUICK.map((id) => all.find((t) => t.id === id)).filter(
    (t): t is MenuTest => !!t && !cannotAsk(t),
  );
  const quickIds = quick.map((t) => t.id);
  const hits = q.trim() || section ? searchMenu(all, q, section) : [];
  /* Offered first, then what the lab does not offer, so a search still says why a test is missing. */
  const ranked = [...hits.filter(isOffered), ...hits.filter((t) => !isOffered(t))];
  const toggle = (id: string) =>
    setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const profiles = lab.menu.profiles.filter((p) =>
    p.tests.some((id) => all.some((t) => t.id === id && !cannotAsk(t))),
  );
  return (
    <div className="flex flex-col gap-3">
      {quick.length ? (
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">Common</span>
          <ChipGroup
            label="Common tests"
            options={quick.map((t) => ({ value: t.id, label: t.short[0] ?? t.name }))}
            value={chosen.filter((x) => quickIds.includes(x))}
            onChange={(v) => setChosen([...chosen.filter((x) => !quickIds.includes(x)), ...v])}
          />
        </div>
      ) : null}
      {profiles.length ? (
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-cap text-tk-ink-2 font-medium">The lab&rsquo;s profiles</span>
          <span className="flex flex-wrap gap-1">
            {profiles.map((p) => (
              <Button
                key={p.id}
                size="s"
                onClick={() =>
                  setChosen([
                    ...chosen,
                    ...p.tests.filter(
                      (id) => !chosen.includes(id) && all.some((t) => t.id === id && !cannotAsk(t)),
                    ),
                  ])
                }
              >
                {p.name}
              </Button>
            ))}
          </span>
        </div>
      ) : null}
      <div className={CARD}>
        <div className="border-tk-line flex flex-col gap-2 border-b p-3">
          <SearchField
            label="Find a test by name, short name or specimen"
            placeholder="Find a test by name, short name or specimen"
            value={q}
            onChange={setQ}
            className="min-w-0"
          />
          <span className="flex flex-wrap gap-1" role="group" aria-label="Section">
            {REQ_SECTIONS.map((k) => (
              <FilterChip
                key={k}
                label={REQ_SECTION_WORD[k]}
                n={offered.filter((t) => t.section === k).length}
                on={section === k}
                onClick={() => setSection(section === k ? "" : k)}
              />
            ))}
          </span>
        </div>
        {ranked.length ? (
          <Lines label="Tests">
            {ranked.slice(0, SHOWN).map((t) => (
              <TestRow
                key={t.id}
                t={t}
                on={chosen.includes(t.id)}
                onToggle={() => toggle(t.id)}
                onTransfusion={onTransfusion}
              />
            ))}
          </Lines>
        ) : (
          <Quiet>
            {q.trim() || section
              ? "No test by that name in the catalogue."
              : `Search or pick a section: ${offered.length} tests on this lab's menu.`}
          </Quiet>
        )}
        {ranked.length > SHOWN ? (
          <Quiet>{ranked.length - SHOWN} more. Narrow the search.</Quiet>
        ) : null}
      </div>
      {section === "tx" ? (
        <span className="text-cap text-tk-ink-3">
          Blood for transfusion is asked on the transfusion request the Blood transfusion page uses.
        </span>
      ) : null}
    </div>
  );
}

/* ─── One chosen test: what it needs, and its questions ───────────────────────────────────────────── */

function ChosenTest({
  t,
  lab,
  sex,
  answers,
  onAnswer,
  onRemove,
}: {
  t: MenuTest;
  lab: LabState;
  sex: "Female" | "Male";
  answers: Answers;
  onAnswer: (q: string, v: string) => void;
  onRemove: () => void;
}) {
  const qs = asked(t, sex, answers);
  return (
    <li className={CARD}>
      <div className="flex flex-wrap items-start gap-2 px-3 pt-2.5">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-ui text-tk-ink font-semibold">{t.name}</span>
          <span className="text-cap text-tk-ink-3">
            {t.specimen} · {t.tube || NO_TUBE}
          </span>
          <span className="text-cap text-tk-ink-3">{routeOf(lab, t)}</span>
        </span>
        <span className="flex flex-wrap items-center gap-1">
          <Tag>{REQ_SECTION_WORD[t.section]}</Tag>
          {smsHeld(t) ? <Tag>Not sent by SMS</Tag> : null}
        </span>
        <IconButton label={`Remove ${t.name}`} onClick={onRemove}>
          <XIcon {...ICON} className="size-3.5" />
        </IconButton>
      </div>
      {qs.length ? (
        <div className="flex flex-col gap-3 px-3 pt-2 pb-3">
          {qs.map((q) =>
            q.options ? (
              <ChipPick<string>
                key={q.id}
                label={q.ask}
                value={answers[akey(t.id, q.id)] ?? ""}
                onChange={(v) => onAnswer(q.id, v)}
                options={q.options.map((o) => ({ value: o, label: o }))}
                note={q.note}
              />
            ) : (
              <TextField
                key={q.id}
                label={q.ask}
                hint={q.note}
                value={answers[akey(t.id, q.id)] ?? ""}
                onChange={(v) => onAnswer(q.id, v)}
              />
            ),
          )}
        </div>
      ) : (
        <span className="text-cap text-tk-ink-3 block px-3 pt-1 pb-2.5">Nothing to answer.</span>
      )}
    </li>
  );
}

/* ─── The aside: what the lab will receive ────────────────────────────────────────────────────────── */

function TubeRows({ tubes }: { tubes: Tube[] }) {
  return (
    <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
      {tubes.map((x) => (
        <li key={x.key} className="flex flex-col gap-0.5 py-1.5">
          <span className="text-ui text-tk-ink font-medium">{x.word}</span>
          <span className="text-cap text-tk-ink-2">
            {x.tests.map((y) => y.test.short[0] ?? y.test.name).join(" + ")}
            {x.shared ? " · one shared tube (sample rule; the lab confirms)" : ""}
          </span>
          <span className="text-cap text-tk-ink-3">
            {x.volume ? `Catalogue: ${x.volume}` : "Volume: not set in the catalogue"}
          </span>
          {x.limits.map((l) => (
            <span key={l.test.id} className="text-cap text-tk-ink-3">
              {l.rule} ({l.src}, sample)
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

function CheckRows({ checks }: { checks: ReqCheck[] }) {
  if (!checks.length) return <span className="text-cap text-tk-ink-3">Nothing to flag.</span>;
  return (
    <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0">
      {checks.map((c) => (
        <li key={c.key} className="flex flex-col gap-1 py-1.5">
          <span className="flex flex-wrap items-center gap-1.5">
            {c.kind === "state" ? (
              <StatusTag tone="caution">{c.tag}</StatusTag>
            ) : (
              <Tag state={c.kind === "stop" ? "doing" : "todo"}>{c.tag}</Tag>
            )}
            <span className="text-ui text-tk-ink font-medium">{c.title}</span>
          </span>
          <span className="text-cap text-tk-ink-2">{c.text}</span>
        </li>
      ))}
    </ul>
  );
}

function summaryLines(d: Draft, tests: MenuTest[]) {
  return [
    d.pt ? `${d.pt.no ?? "Patient number not given"} · ${d.pt.age} · ${d.pt.sex}` : null,
    tests.length ? tests.map((t) => t.name).join(", ") : "No tests yet",
    `${REQ_URGENCY_WORD[d.urgency]}${d.urgency !== "routine" && d.why.trim() ? `: ${d.why.trim()}` : ""}`,
    `Clinical question: ${d.question.trim() || "none written"}`,
    `Working diagnosis: ${d.diagnosis.trim() || "none written"}`,
    `${d.ward || "Ward or clinic not chosen"}${d.bed.trim() ? ` · ${d.bed.trim()}` : ""} · ${d.by.trim() || "requester not given"} · ${d.contact.trim() || "no phone"}`,
    `${d.collector ? COLLECTOR_WORD[d.collector] : "Collector not chosen"} · ${d.round ? roundWord(d.round) : "time not chosen"}`,
  ];
}

function Aside({ lab, d, tests, id }: { lab: LabState; d: Draft; tests: MenuTest[]; id: string }) {
  const tubes = tubePlan(tests);
  const checks = checksFor(lab, d.pt, tests, d.answers);
  const reception = receptionChecks(tests);
  return (
    <>
      <Recorded
        title="What the lab will receive"
        head={
          <>
            <Code>{id}</Code> · {d.pt?.name ?? "No patient chosen"}
          </>
        }
        lines={summaryLines(d, tests)}
        after="It joins Ward orders · Requests as written here."
      />
      <Side label={`Checks · ${checks.length}`}>
        <CheckRows checks={checks} />
      </Side>
      {tests.length ? (
        <>
          <Side label={`Tubes and containers · ${tubes.length}`}>
            <TubeRows tubes={tubes} />
          </Side>
          <Side label="Labels">
            <span className="text-cap text-tk-ink-2">
              {tests.length} {tests.length === 1 ? "label" : "labels"}, one per test, printed by the
              lab with the specimen number when the request goes for collection.
            </span>
          </Side>
          <Side label="Reception will check">
            <ul className="text-cap text-tk-ink-2 m-0 flex list-disc flex-col gap-0.5 pl-4">
              {reception.map((r) => (
                <li key={r.id}>{r.ask}</li>
              ))}
            </ul>
          </Side>
        </>
      ) : null}
    </>
  );
}

/* ─── The dialog ──────────────────────────────────────────────────────────────────────────────────── */

const URGENCIES: ReqUrgency[] = ["routine", "urgent", "emergency"];
const roundOpts = ROUNDS.map((r) => ({
  value: r.id,
  label: r.at ? `${r.label} ${r.at}` : r.label,
  disabledReason: r.at && mins(r.at) < mins(NOW.time) ? `Went at ${r.at}` : undefined,
}));

export interface RequestDefaults {
  ward: string;
  by: string;
  contact: string;
}

export function RequestDialog({
  lab,
  patient,
  patients,
  defaults,
  nextId,
  onClose,
  onSend,
  onTransfusion,
  onOpenOrders,
}: {
  lab: LabState;
  /** The patient, when the desk already has one (the ward desk). */
  patient?: ReqPatient;
  /** Patients to choose from (the lab desk's records). */
  patients?: string[];
  defaults: RequestDefaults;
  nextId: string;
  onClose: () => void;
  onSend: (o: WardOrder) => void;
  onTransfusion?: () => void;
  onOpenOrders?: () => void;
}) {
  const all = useMemo(() => menuTests(lab), [lab]);
  const [d, setD] = useState<Draft>({
    pt: patient ?? null,
    ward: defaults.ward,
    bed: "",
    by: defaults.by,
    contact: defaults.contact,
    urgency: "routine",
    why: "",
    question: "",
    diagnosis: "",
    collector: "",
    round: "",
    tests: [],
    answers: {},
  });
  const [step, setStep] = useState<"form" | "print" | "sent">("form");
  const [paper, setPaper] = useState<Paper>("A4");
  const [blank, setBlank] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const set = (x: Partial<Draft>) => setD((o) => ({ ...o, ...x }));
  const tests = d.tests.map((id) => all.find((t) => t.id === id)).filter((t): t is MenuTest => !!t);
  const id = sent ?? nextId;
  const missing = missingOf(d, tests);
  const dx = d.pt?.dx ?? (d.pt?.key ? ptDx(lab, d.pt.key) : []);
  const sex = d.pt?.sex ?? "Female";
  const blankNo = fmtNo(Math.max(0, ...lab.forms.map((f) => formNo(f.no))) + 1);
  const head = blank
    ? "Laboratory request form · blank"
    : `${d.pt?.name ?? "No patient"} · ${d.pt?.no ?? "no number"} · ${id}`;

  if (step === "print")
    return (
      <FormDialog open wide onClose={onClose} title="Print · Lab request form">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="s" onClick={() => setStep(sent ? "sent" : "form")}>
            Back
          </Button>
          <Segments<Paper>
            label="Paper size"
            value={paper}
            onChange={setPaper}
            options={[
              { value: "A4", label: "A4" },
              { value: "A5", label: "A5" },
            ]}
          />
          <Segments<"filled" | "blank">
            label="Form"
            value={blank ? "blank" : "filled"}
            onChange={(v) => setBlank(v === "blank")}
            options={[
              { value: "filled", label: "This request" },
              { value: "blank", label: "Blank, for downtime" },
            ]}
          />
          <Button
            size="s"
            tone="primary"
            icon={<PrinterIcon {...ICON} className="size-4" />}
            onClick={() => {
              try {
                window.print();
              } catch {
                /* A browser without printing still shows the preview. */
              }
            }}
          >
            Print
          </Button>
        </div>
        <PrintPreview paper={paper} head={head}>
          <RequestPaperForm
            no={blank ? blankNo : id}
            blank={blank}
            request={{ draft: d, tests }}
            menu={lab.menu}
          />
        </PrintPreview>
        <PrintCopy paper={paper} head={head}>
          <RequestPaperForm
            no={blank ? blankNo : id}
            blank={blank}
            request={{ draft: d, tests }}
            menu={lab.menu}
          />
        </PrintCopy>
      </FormDialog>
    );

  if (step === "sent")
    return (
      <FormDialog
        open
        wide
        onClose={onClose}
        title={`Sent · ${id}`}
        extra={
          <>
            <Button onClick={() => setStep("print")}>Print the form</Button>
            {onOpenOrders ? (
              <Button tone="primary" onClick={onOpenOrders}>
                Open in Ward orders
              </Button>
            ) : null}
          </>
        }
      >
        <Banner tone="accent" title="The lab has the request">
          It is in Ward orders · Requests as {id}, waiting to be sent for collection.
        </Banner>
        <DialogCols asideLabel="Tubes" aside={<TubeRows tubes={tubePlan(tests)} />}>
          <Recorded
            title="What the lab sees"
            head={
              <>
                <Code>{id}</Code> · {d.pt?.name}
              </>
            }
            lines={summaryLines(d, tests)}
          />
          <Side label="Answers on the tests">
            <ul className="text-cap text-tk-ink-2 m-0 flex list-none flex-col gap-0.5 p-0">
              {tests.flatMap((t) =>
                asked(t, sex, d.answers).map((q) => (
                  <li key={akey(t.id, q.id)}>
                    {t.short[0] ?? t.name} · {q.ask}: {d.answers[akey(t.id, q.id)]}
                  </li>
                )),
              )}
              {tests.every((t) => !asked(t, sex, d.answers).length) ? <li>None asked.</li> : null}
            </ul>
          </Side>
        </DialogCols>
      </FormDialog>
    );

  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title="Lab request"
      submit="Send to the lab"
      missing={missing}
      extra={<Button onClick={() => setStep("print")}>Print the form</Button>}
      onSubmit={() => {
        if (missing) return;
        const o = toOrder(d, tests, nextId);
        onSend(o);
        setSent(nextId);
        setStep("sent");
      }}
    >
      <DialogCols
        asideLabel="What the lab will receive"
        aside={<Aside lab={lab} d={d} tests={tests} id={id} />}
      >
        <Sub>Patient</Sub>
        {patients ? (
          <PickField<string>
            label="Patient"
            value={d.pt?.key ?? ""}
            onChange={(k) => set({ pt: ptOf(k) })}
            placeholder="Choose the patient"
            options={patients.map((k) => ({
              value: k,
              label: `${PTS[k]!.name} · ${PTS[k]!.no}`,
            }))}
          />
        ) : null}
        {d.pt ? <PatientInset p={d.pt} /> : null}

        <Sub aside={tests.length ? `${tests.length} chosen` : undefined}>Tests</Sub>
        <TestPicker
          lab={lab}
          all={all}
          chosen={d.tests}
          setChosen={(ids) => set({ tests: ids })}
          onTransfusion={onTransfusion}
        />
        {tests.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="Chosen tests">
            {tests.map((t) => (
              <ChosenTest
                key={t.id}
                t={t}
                lab={lab}
                sex={sex}
                answers={d.answers}
                onAnswer={(q, v) => set({ answers: { ...d.answers, [akey(t.id, q)]: v } })}
                onRemove={() => set({ tests: d.tests.filter((x) => x !== t.id) })}
              />
            ))}
          </ul>
        ) : null}

        <Sub>Request</Sub>
        <PickField<string>
          label="Ward or clinic"
          value={d.ward}
          onChange={(w) =>
            set({
              ward: w,
              by: d.by || WARD_TEAM[w]?.doctor || "",
              contact: d.contact || WARD_TEAM[w]?.ext || "",
            })
          }
          placeholder="Choose"
          options={WARDS.map((w) => ({ value: w, label: w }))}
        />
        <TextField label="Bed" optional value={d.bed} onChange={(v) => set({ bed: v })} />
        <TextField label="Requester" value={d.by} onChange={(v) => set({ by: v })} />
        <TextField
          label="Phone, extension or bleep"
          value={d.contact}
          onChange={(v) => set({ contact: v })}
        />
        <ChipPick<ReqUrgency>
          label="Urgency"
          value={d.urgency}
          onChange={(u) => set({ urgency: u, round: u === "routine" ? d.round : d.round || "now" })}
          options={URGENCIES.map((u) => ({ value: u, label: REQ_URGENCY_WORD[u] }))}
        />
        {d.urgency !== "routine" ? (
          <TextField
            label={`Why it is ${d.urgency}`}
            value={d.why}
            onChange={(v) => set({ why: v })}
          />
        ) : null}
        <TextField
          label="Clinical question"
          hint="What the result should answer"
          rows={2}
          value={d.question}
          onChange={(v) => set({ question: v })}
        />
        <TextField
          label="Working diagnosis"
          hint={
            dx.length
              ? "Take it from the patient's record below, or write it."
              : d.pt
                ? "Nothing on the patient's record; write it."
                : undefined
          }
          value={d.diagnosis}
          onChange={(v) => set({ diagnosis: v })}
        />
        {dx.length ? (
          <ChipPick<string>
            label="From the patient's record"
            value={dx.some((x) => x.text === d.diagnosis) ? d.diagnosis : ""}
            onChange={(v) => set({ diagnosis: v })}
            options={dx.map((x) => ({ value: x.text, label: x.text }))}
            note={`Sources: ${dx.map((x) => x.from).join(" · ")}. Check it still fits before sending.`}
          />
        ) : null}
        <ChipPick<Collector>
          label="Who collects"
          value={d.collector}
          onChange={(c) => set({ collector: c })}
          options={(["ward", "lab"] as const).map((c) => ({
            value: c,
            label: COLLECTOR_WORD[c],
          }))}
        />
        <ChipPick<RoundId>
          label="When"
          value={d.round}
          onChange={(r) => set({ round: r })}
          options={roundOpts}
          note="The lab's phlebotomy rounds (sample times)."
        />
        <span className="text-cap text-tk-ink-3">
          Questions, tube sharing and check wording are a sample, not CSO-signed.
        </span>
      </DialogCols>
    </FormDialog>
  );
}

/* ─── The lab desk: a request taken at the lab (walk-in, outpatient, phoned or paper) ─────────────── */

export function RequestDialogs() {
  const { s, ask, setAsk, mut, say, me, go } = useLab();
  if (ask?.kind !== "lab_request") return null;
  return (
    <RequestDialog
      lab={s}
      patients={Object.keys(PTS)}
      defaults={{ ward: "", by: "", contact: "" }}
      nextId={`RQ-${s.pre.nextRq}`}
      onClose={() => setAsk(null)}
      onSend={(o) => {
        mut((x) => {
          x.pre.orders.unshift(o);
          x.pre.nextRq += 1;
          log(x, me, "Bench", "Took a lab request", `${o.id} · ${PTS[o.pt]?.name ?? o.pt}`);
        });
        say(`${o.id} is in Ward orders · Requests.`);
      }}
      onTransfusion={() => {
        setAsk({ kind: "tx_new" });
        go("transfusion");
      }}
      onOpenOrders={() => {
        setAsk(null);
        go("orders", "requests");
      }}
    />
  );
}

/* ─── The ward desk: the same form, over a copy of the lab's sample start ─────────────────────────── */

/** A ward patient as the form names them: "M · 61" becomes 61 y, Male. */
export function wardPatient(
  name: string,
  who: string,
  code: string | null,
  dx: ReqDx[] = [],
): ReqPatient {
  const age = /\d+/.exec(who)?.[0];
  return {
    dx,
    name,
    no: code,
    age: age ? `${age} y` : "Age not recorded",
    sex: /^F/i.test(who) ? "Female" : "Male",
  };
}

export function WardLabRequest({
  patient,
  defaults,
  onClose,
  onSent,
}: {
  patient: ReqPatient;
  defaults: RequestDefaults;
  onClose: () => void;
  onSent: (o: WardOrder) => void;
}) {
  const lab = useMemo(() => seed(), []);
  return (
    <RequestDialog
      lab={lab}
      patient={patient}
      defaults={defaults}
      nextId={`RQ-${lab.pre.nextRq}`}
      onClose={onClose}
      onSend={onSent}
    />
  );
}
