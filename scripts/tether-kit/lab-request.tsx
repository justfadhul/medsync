/**
 * The lab request form, drawn in the lab desk's own parts: four numbered parts (patient, tests, clinical details,
 * requester and collection) with a progress strip over them, and what the lab will receive said back on the
 * right: what is still needed, the checks, the tubes, where each test goes and what reception will check.
 * It reads the desk as it stands (lab-request-data.ts): the test menu and its profiles, the tubes and reception's
 * checks from Ward orders, what the lab already holds today for the patient, send-outs, microbiology's questions,
 * the held-from-SMS rule, the analysers, stock and downtime. A sent request joins Ward orders · Requests in the
 * shape that page keeps.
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
  Earlier,
  MenuTest,
  Need,
  ReqCheck,
  ReqDx,
  ReqPatient,
  ReqSection,
  ReqStep,
  ReqUrgency,
  Tube,
} from "./lab-request-data";
import type { KeyboardEvent, ReactNode } from "react";
import { useId, useMemo, useState } from "react";
import { CheckIcon, CircleDashedIcon, PrinterIcon, WifiOffIcon, XIcon } from "lucide-react";

import {
  Banner,
  Button,
  Chip,
  ChipGroup,
  Code,
  cx,
  ICON,
  IconButton,
  Kbd,
  NUM,
  SearchField,
  Segments,
  StatusTag,
  Stepper,
  Tag,
} from "@/components/tether-kit";
import { ChipPick, Empty } from "./desk-fields";
import { FormDialog, Inset, Line, Lines, PickField, Quiet, TextField } from "./desk-frame";
import { CARD, DialogCols, FilterChip, Side } from "./desk-parts";
import { log, NOW, PTS, useLab, WARDS } from "./lab-data";
import { fmtNo, formNo, liveDowntime } from "./lab-downtime-data";
import { HOURS_WORD } from "./lab-menu-data";
import { NO_TUBE, ROUNDS, roundWord, WARD_TEAM } from "./lab-orders-data";
import { Recorded } from "./lab-parts";
import { PrintPreview } from "./lab-print";
import {
  akey,
  asked,
  askedToday,
  cannotAsk,
  checksFor,
  COLLECTOR_WORD,
  isOffered,
  isTransfusion,
  menuTests,
  missingOf,
  needsOf,
  profileOf,
  ptDx,
  ptOf,
  ptToday,
  QUICK,
  receptionChecks,
  REQ_SECTION_WORD,
  REQ_SECTIONS,
  REQ_STEP_WORD,
  REQ_STEPS,
  REQ_URGENCY_WORD,
  routeOf,
  searchMenu,
  smsHeld,
  toOrder,
  tubePlan,
  unanswered,
} from "./lab-request-data";
import { PrintCopy, RequestPaperForm } from "./lab-request-print";
import { seed } from "./lab-seed";

const SHOWN = 8;
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const shortOf = (t: MenuTest) => t.short[0] ?? t.name;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A sunk, borderless panel inside a card or a part of the form (rule: never a bordered box in a bordered box). */
const SUNK = "bg-tk-sunk rounded-ctl";

/* ─── A part of the form: a number, a title, and what it still needs ──────────────────────────────── */

function Part({
  id,
  n,
  step,
  needs,
  aside,
  children,
}: {
  id: string;
  n: number;
  step: ReqStep;
  needs: Need[];
  aside?: ReactNode;
  children: ReactNode;
}) {
  const left = needs.filter((x) => x.step === step);
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      className="border-tk-line flex scroll-mt-2 flex-col gap-3 border-t pt-5 first:border-t-0 first:pt-0"
    >
      <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
        <span
          aria-hidden
          className={cx(
            "rounded-mark text-cap inline-flex size-6 shrink-0 items-center justify-center font-semibold",
            NUM,
            left.length ? "border-tk-line-strong text-tk-ink-2 border" : "bg-tk-sunk text-tk-ink-2",
          )}
        >
          {left.length ? n : <CheckIcon {...ICON} className="size-3.5" />}
        </span>
        <h3
          id={`${id}-h`}
          tabIndex={-1}
          className="text-title text-tk-ink m-0 font-semibold focus-visible:outline-none"
        >
          {REQ_STEP_WORD[step]}
        </h3>
        {aside ? <span className="text-cap text-tk-ink-3">{aside}</span> : null}
        <span className="text-cap text-tk-ink-3 ml-auto">
          {left.length ? `${left.length} needed` : "Complete"}
        </span>
      </header>
      {children}
    </section>
  );
}

/* ─── The patient ─────────────────────────────────────────────────────────────────────────────────── */

function PatientInset({ p }: { p: ReqPatient }) {
  return (
    <Inset>
      <span className="text-body font-semibold">{p.name}</span>
      <span className={cx("text-cap text-tk-ink-2", NUM)}>
        {p.no ?? "Patient number not given"} · {p.age} · {p.sex}
      </span>
    </Inset>
  );
}

/** What the lab already holds today for this patient: one row per test, to see before asking again. */
function TodayRows({
  rows,
  chosen,
  onAdd,
}: {
  rows: { test: MenuTest; seen: Earlier[] }[];
  chosen: string[];
  onAdd: (id: string) => void;
}) {
  if (!rows.length)
    return (
      <span className="text-cap text-tk-ink-3">
        Nothing asked for this patient at the lab today.
      </span>
    );
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-cap text-tk-ink-2 font-medium">
        At the lab today for this patient · {rows.length}
      </span>
      <div className={CARD}>
        <Lines label="At the lab today for this patient">
          {rows.map((r) => (
            <Line
              key={r.test.id}
              title={r.test.name}
              note={r.seen.map((x) => x.word).join("; ")}
              action={
                chosen.includes(r.test.id) ? (
                  <Tag state="doing">On this request</Tag>
                ) : (
                  <Button size="s" onClick={() => onAdd(r.test.id)}>
                    Ask again
                  </Button>
                )
              }
            />
          ))}
        </Lines>
      </div>
    </div>
  );
}

/* ─── Choosing tests ──────────────────────────────────────────────────────────────────────────────── */

function TestRow({
  t,
  on,
  earlier,
  onToggle,
  onTransfusion,
}: {
  t: MenuTest;
  on: boolean;
  earlier: Earlier[];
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
          {earlier.length ? <Tag state="doing">Asked today · {earlier[0]!.id}</Tag> : null}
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
            icon={on ? <CheckIcon {...ICON} className="size-3.5" /> : undefined}
            aria-label={`${on ? "Remove" : "Add"} ${t.name}`}
          >
            {on ? "Added" : "Add"}
          </Button>
        )
      }
    />
  );
}

function QuickPicks({
  all,
  lab,
  chosen,
  setChosen,
}: {
  all: MenuTest[];
  lab: LabState;
  chosen: string[];
  setChosen: (ids: string[]) => void;
}) {
  const quick = QUICK.map((id) => all.find((t) => t.id === id)).filter(
    (t): t is MenuTest => !!t && !cannotAsk(t),
  );
  const quickIds = quick.map((t) => t.id);
  const profiles = lab.menu.profiles
    .map((p) => ({ p, ...profileOf(all, p) }))
    .filter((x) => x.add.length);
  const whole = (add: MenuTest[]) => add.every((t) => chosen.includes(t.id));
  const skipped = profiles.filter((x) => whole(x.add) && x.skip.length);
  return (
    <div className={cx(SUNK, "flex flex-col gap-3 p-3")}>
      {quick.length ? (
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-cap text-tk-ink-2 font-medium">Common tests</span>
          <ChipGroup
            label="Common tests"
            options={quick.map((t) => ({ value: t.id, label: shortOf(t) }))}
            value={chosen.filter((x) => quickIds.includes(x))}
            onChange={(v) => setChosen([...chosen.filter((x) => !quickIds.includes(x)), ...v])}
          />
        </div>
      ) : null}
      {profiles.length ? (
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="text-cap text-tk-ink-2 font-medium">The lab&rsquo;s profiles</span>
          <span role="group" aria-label="The lab's profiles" className="flex flex-wrap gap-1">
            {profiles.map(({ p, add }) => {
              const on = whole(add);
              const ids = add.map((t) => t.id);
              return (
                <Chip
                  key={p.id}
                  selected={on}
                  onClick={() =>
                    setChosen(
                      on
                        ? chosen.filter((x) => !ids.includes(x))
                        : [...chosen, ...ids.filter((x) => !chosen.includes(x))],
                    )
                  }
                >
                  {p.name}
                  <span className={cx("text-tk-ink-3 font-normal", NUM)}>{add.length}</span>
                </Chip>
              );
            })}
          </span>
          {skipped.map(({ p, skip }) => (
            <span key={p.id} className="text-cap text-tk-ink-3">
              {p.name}: {skip.map((x) => `${x.test.name} is not added. ${x.why}`).join(" ")}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TestSearch({
  lab,
  all,
  ptKey,
  chosen,
  setChosen,
  onTransfusion,
}: {
  lab: LabState;
  all: MenuTest[];
  ptKey?: string;
  chosen: string[];
  setChosen: (ids: string[]) => void;
  onTransfusion?: () => void;
}) {
  const [q, setQ] = useState("");
  const [section, setSection] = useState<ReqSection | "">("");
  const offered = all.filter(isOffered);
  const hits = q.trim() || section ? searchMenu(all, q, section) : [];
  /* Offered first, then what the lab does not offer, so a search still says why a test is missing. */
  const ranked = [...hits.filter(isOffered), ...hits.filter((t) => !isOffered(t))];
  const toggle = (id: string) =>
    setChosen(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]);
  const first = ranked.find((t) => !cannotAsk(t) && !chosen.includes(t.id));
  return (
    <div className={CARD}>
      <div className="border-tk-line flex flex-col gap-2 border-b p-3">
        <SearchField
          label="Find a test by name, short name or specimen"
          placeholder="Name, short name or specimen"
          value={q}
          onChange={setQ}
          onSubmit={() => {
            if (!first) return;
            setChosen([...chosen, first.id]);
            setQ("");
          }}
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
        {first && q.trim() ? (
          <span className="text-cap text-tk-ink-3">
            <Kbd>Enter</Kbd> adds {first.name}.
          </span>
        ) : null}
      </div>
      {ranked.length ? (
        <Lines label="Tests found">
          {ranked.slice(0, SHOWN).map((t) => (
            <TestRow
              key={t.id}
              t={t}
              on={chosen.includes(t.id)}
              earlier={ptKey ? askedToday(lab, ptKey, t) : []}
              onToggle={() => toggle(t.id)}
              onTransfusion={onTransfusion}
            />
          ))}
        </Lines>
      ) : (
        <Quiet>
          {q.trim()
            ? `No test matches "${q.trim()}". Try the short name (U&E, FBC) or the specimen (urine, CSF).`
            : section
              ? `Nothing in ${REQ_SECTION_WORD[section]} on this lab's menu.`
              : `Search, or pick a section: ${offered.length} tests on this lab's menu.`}
        </Quiet>
      )}
      {ranked.length > SHOWN ? (
        <Quiet>{ranked.length - SHOWN} more. Narrow the search.</Quiet>
      ) : null}
      {section === "tx" ? (
        <Quiet>
          Blood for transfusion is asked on the transfusion request the Blood transfusion page uses.
        </Quiet>
      ) : null}
    </div>
  );
}

/* ─── The chosen tests: what each needs, its questions inline ─────────────────────────────────────── */

function ChosenRow({
  t,
  sex,
  answers,
  earlier,
  onAnswer,
  onRemove,
}: {
  t: MenuTest;
  sex: "Female" | "Male";
  answers: Answers;
  earlier: Earlier[];
  onAnswer: (q: string, v: string) => void;
  onRemove: () => void;
}) {
  const qs = asked(t, sex, answers);
  const open = unanswered([t], sex, answers).length;
  return (
    <li className="flex flex-col gap-2.5 px-3 py-3">
      <div className="flex items-start gap-2">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-ui text-tk-ink font-semibold">{t.name}</span>
          <span className="text-cap text-tk-ink-3">
            {t.specimen} · {t.tube || NO_TUBE}
          </span>
          <span className="flex flex-wrap items-center gap-1 pt-1">
            <Tag>{REQ_SECTION_WORD[t.section]}</Tag>
            {smsHeld(t) ? <Tag>Not sent by SMS</Tag> : null}
            {earlier.length ? <Tag state="doing">Asked today · {earlier[0]!.id}</Tag> : null}
            {qs.length ? (
              open ? (
                <Tag state="todo">{plural(open, "answer")} to give</Tag>
              ) : (
                <Tag state="done" icon={<CheckIcon {...ICON} className="size-3" />}>
                  Answered
                </Tag>
              )
            ) : null}
          </span>
        </span>
        <IconButton label={`Remove ${t.name}`} onClick={onRemove}>
          <XIcon {...ICON} className="size-4" />
        </IconButton>
      </div>
      {qs.length ? (
        <div className={cx(SUNK, "grid gap-3 p-3 @lg:grid-cols-2")}>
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
      ) : null}
    </li>
  );
}

function ChosenTests({
  lab,
  tests,
  ptKey,
  sex,
  answers,
  onAnswer,
  onRemove,
  onClear,
}: {
  lab: LabState;
  tests: MenuTest[];
  ptKey?: string;
  sex: "Female" | "Male";
  answers: Answers;
  onAnswer: (t: string, q: string, v: string) => void;
  onRemove: (t: string) => void;
  onClear: () => void;
}) {
  if (!tests.length)
    return (
      <div className={CARD}>
        <Empty
          title="No tests on this request yet"
          why="Search the menu, tap a common test, or add one of the lab's profiles. Each test's questions appear here."
        />
      </div>
    );
  return (
    <div className={CARD}>
      <div className="border-tk-line flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <span className="text-ui text-tk-ink font-semibold">On this request</span>
        <span className={cx("text-cap text-tk-ink-3", NUM)}>{plural(tests.length, "test")}</span>
        <span className="ml-auto">
          <Button size="s" tone="ghost" onClick={onClear}>
            Clear all
          </Button>
        </span>
      </div>
      <ul
        className="divide-tk-line m-0 flex list-none flex-col divide-y p-0"
        aria-label="On this request"
      >
        {tests.map((t) => (
          <ChosenRow
            key={t.id}
            t={t}
            sex={sex}
            answers={answers}
            earlier={ptKey ? askedToday(lab, ptKey, t) : []}
            onAnswer={(q, v) => onAnswer(t.id, q, v)}
            onRemove={() => onRemove(t.id)}
          />
        ))}
      </ul>
    </div>
  );
}

/* ─── The aside: what the lab will receive ────────────────────────────────────────────────────────── */

const ROWS = "divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-y p-0";

/** What still stops the request, each a link to its part; or that it is ready, and how to send it. */
function NeedRows({ needs, onGo }: { needs: Need[]; onGo: (s: ReqStep) => void }) {
  if (!needs.length)
    return (
      <div className={cx(SUNK, "text-ui text-tk-ink flex flex-wrap items-center gap-2 px-3 py-2")}>
        <CheckIcon {...ICON} className="text-tk-accent size-4 shrink-0" />
        <span className="font-medium">Ready to send</span>
        <span className="text-cap text-tk-ink-3">
          <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> sends it
        </span>
      </div>
    );
  const steps = REQ_STEPS.filter((s) => needs.some((x) => x.step === s));
  return (
    <ul className={ROWS}>
      {steps.map((s) => {
        const words = needs.filter((x) => x.step === s).map((x) => x.word);
        return (
          <li key={s}>
            <button
              type="button"
              onClick={() => onGo(s)}
              className="hover:bg-tk-hover ease-tk flex w-full items-start gap-2 px-1 py-2 text-left transition-colors duration-100 motion-reduce:transition-none pointer-coarse:min-h-10"
            >
              <CircleDashedIcon {...ICON} className="text-tk-ink-3 mt-0.5 size-3.5 shrink-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-ui text-tk-ink font-medium">{REQ_STEP_WORD[s]}</span>
                <span className="text-cap text-tk-ink-2">
                  {words.join(", ").charAt(0).toUpperCase() + words.join(", ").slice(1)}
                </span>
              </span>
              <span className={cx("text-cap text-tk-ink-3", NUM)}>{words.length}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

const CHECK_ORDER: Record<ReqCheck["kind"], number> = { stop: 0, state: 1, work: 2 };

function CheckRows({ checks }: { checks: ReqCheck[] }) {
  if (!checks.length)
    return <span className="text-cap text-tk-ink-3">Nothing to flag for these tests.</span>;
  const sorted = [...checks].sort((a, b) => CHECK_ORDER[a.kind] - CHECK_ORDER[b.kind]);
  return (
    <ul className={ROWS}>
      {sorted.map((c) => (
        <li key={c.key} className="flex flex-col gap-1 py-2">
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

function TubeRows({ tubes }: { tubes: Tube[] }) {
  return (
    <ul className={ROWS}>
      {tubes.map((x) => (
        <li key={x.key} className="flex flex-col gap-0.5 py-2">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-ui text-tk-ink font-medium">{x.word}</span>
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              {plural(x.tests.length, "test")}
            </span>
          </span>
          <span className="text-cap text-tk-ink-2">
            {x.tests.map((y) => shortOf(y.test)).join(" + ")}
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

function RouteRows({ lab, tests }: { lab: LabState; tests: MenuTest[] }) {
  return (
    <ul className={ROWS}>
      {tests.map((t) => (
        <li key={t.id} className="flex flex-col gap-0.5 py-2">
          <span className="text-ui text-tk-ink font-medium">{t.name}</span>
          <span className="text-cap text-tk-ink-2">{routeOf(lab, t)}</span>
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

function Aside({
  lab,
  d,
  tests,
  id,
  needs,
  onGo,
}: {
  lab: LabState;
  d: Draft;
  tests: MenuTest[];
  id: string;
  needs: Need[];
  onGo: (s: ReqStep) => void;
}) {
  const tubes = tubePlan(tests);
  const checks = checksFor(lab, d.pt, tests, d.answers).filter(
    (c) => c.kind !== "stop" && c.key !== "downtime",
  );
  const reception = receptionChecks(tests);
  return (
    <>
      <Side label={needs.length ? `Still needed · ${needs.length}` : "Status"}>
        <NeedRows needs={needs} onGo={onGo} />
      </Side>
      <Recorded
        title="What the lab will receive"
        head={
          <span className="flex flex-wrap items-center gap-1.5">
            <Code>{id}</Code>
            <span>{d.pt?.name ?? "No patient chosen"}</span>
            <Tag>Draft</Tag>
          </span>
        }
        lines={summaryLines(d, tests)}
        after="Not sent until you send it. It joins Ward orders · Requests as written here."
      />
      <Side label={`Checks · ${checks.length}`}>
        <CheckRows checks={checks} />
      </Side>
      {tests.length ? (
        <>
          <Side label={`Tubes and containers · ${tubes.length}`}>
            <TubeRows tubes={tubes} />
            <span className="text-cap text-tk-ink-3">
              {plural(tests.length, "label")}, one per test, printed by the lab with the specimen
              number when the request goes for collection.
            </span>
          </Side>
          <Side label="Where each test goes">
            <RouteRows lab={lab} tests={tests} />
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

/* ─── Print and sent ──────────────────────────────────────────────────────────────────────────────── */

function PrintStep({
  lab,
  d,
  tests,
  id,
  onBack,
  onClose,
}: {
  lab: LabState;
  d: Draft;
  tests: MenuTest[];
  id: string;
  onBack: () => void;
  onClose: () => void;
}) {
  const [paper, setPaper] = useState<Paper>("A4");
  const [blank, setBlank] = useState(false);
  const blankNo = fmtNo(Math.max(0, ...lab.forms.map((f) => formNo(f.no))) + 1);
  const head = blank
    ? "Laboratory request form · blank"
    : `${d.pt?.name ?? "No patient"} · ${d.pt?.no ?? "no number"} · ${id}`;
  const form = (
    <RequestPaperForm
      no={blank ? blankNo : id}
      blank={blank}
      request={{ draft: d, tests }}
      menu={lab.menu}
    />
  );
  return (
    <FormDialog open wide onClose={onClose} title="Print · Lab request form">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="s" onClick={onBack}>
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
        {form}
      </PrintPreview>
      <PrintCopy paper={paper} head={head}>
        {form}
      </PrintCopy>
    </FormDialog>
  );
}

function SentStep({
  lab,
  d,
  tests,
  id,
  onClose,
  onPrint,
  onAnother,
  onOpenOrders,
}: {
  lab: LabState;
  d: Draft;
  tests: MenuTest[];
  id: string;
  onClose: () => void;
  onPrint: () => void;
  onAnother: () => void;
  onOpenOrders?: () => void;
}) {
  const sex = d.pt?.sex ?? "Female";
  const tubes = tubePlan(tests);
  const lines = tests.flatMap((t) =>
    asked(t, sex, d.answers).map((q) => ({
      key: akey(t.id, q.id),
      text: `${shortOf(t)} · ${q.ask}: ${d.answers[akey(t.id, q.id)]}`,
    })),
  );
  const next = [
    `In Ward orders · Requests as ${id}, waiting to be sent for collection.`,
    `${d.collector ? COLLECTOR_WORD[d.collector] : "The collector"} takes the sample${d.round ? ` · ${roundWord(d.round)}` : ""}: ${plural(tubes.length, "tube or container", "tubes or containers")}, ${plural(tests.length, "label")} printed by the lab.`,
    `Reception checks the specimens against the lab's acceptance criteria on arrival.`,
  ];
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Sent · ${id}`}
      extra={
        <>
          <Button onClick={onPrint}>Print the form</Button>
          <Button onClick={onAnother}>Another request for {d.pt?.name ?? "this patient"}</Button>
          {onOpenOrders ? (
            <Button tone="primary" onClick={onOpenOrders}>
              Open in Ward orders
            </Button>
          ) : null}
        </>
      }
    >
      <Banner
        tone="accent"
        icon={<CheckIcon {...ICON} />}
        title={`The lab has ${id} for ${d.pt?.name ?? "the patient"}.`}
      >
        {plural(tests.length, "test")} · {REQ_URGENCY_WORD[d.urgency]}
      </Banner>
      <DialogCols
        asideLabel="Tubes and routes"
        aside={
          <>
            <Side label={`Tubes and containers · ${tubes.length}`}>
              <TubeRows tubes={tubes} />
            </Side>
            <Side label="Where each test goes">
              <RouteRows lab={lab} tests={tests} />
            </Side>
          </>
        }
      >
        <Recorded
          title="What the lab sees"
          head={
            <span className="flex flex-wrap items-center gap-1.5">
              <Code>{id}</Code>
              <span>{d.pt?.name}</span>
              <Tag state="done">Sent {NOW.time}</Tag>
            </span>
          }
          lines={summaryLines(d, tests)}
        />
        <Side label="Answers on the tests">
          {lines.length ? (
            <ul className={ROWS}>
              {lines.map((l) => (
                <li key={l.key} className="text-cap text-tk-ink-2 py-1.5">
                  {l.text}
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-cap text-tk-ink-3">No test on this request asks a question.</span>
          )}
        </Side>
        <Side label="What happens next">
          <ol className="m-0 flex list-none flex-col gap-2 p-0">
            {next.map((x, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span
                  aria-hidden
                  className={cx(
                    "rounded-mark bg-tk-sunk text-cap text-tk-ink-2 inline-flex size-5 shrink-0 items-center justify-center font-semibold",
                    NUM,
                  )}
                >
                  {i + 1}
                </span>
                <span className="text-ui text-tk-ink-2">{x}</span>
              </li>
            ))}
          </ol>
        </Side>
      </DialogCols>
    </FormDialog>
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

const fresh = (pt: ReqPatient | null, x: RequestDefaults, bed = ""): Draft => ({
  pt,
  ward: x.ward,
  bed,
  by: x.by,
  contact: x.contact,
  urgency: "routine",
  why: "",
  question: "",
  diagnosis: "",
  collector: "",
  round: "",
  tests: [],
  answers: {},
});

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
  const uid = useId();
  const all = useMemo(() => menuTests(lab), [lab]);
  const [d, setD] = useState<Draft>(() => fresh(patient ?? null, defaults));
  const [step, setStep] = useState<"form" | "print" | "sent">("form");
  const [sent, setSent] = useState<string | null>(null);
  const set = (x: Partial<Draft>) => setD((o) => ({ ...o, ...x }));
  const tests = d.tests.map((id) => all.find((t) => t.id === id)).filter((t): t is MenuTest => !!t);
  const id = sent ?? nextId;
  const needs = needsOf(d, tests);
  const missing = missingOf(d, tests);
  const dx = d.pt?.dx ?? (d.pt?.key ? ptDx(lab, d.pt.key) : []);
  const sex = d.pt?.sex ?? "Female";
  const today = d.pt?.key ? ptToday(lab, d.pt.key, all) : [];
  const dt = liveDowntime(lab);
  const partId = (s: ReqStep) => `${uid}-${s}`;
  const go = (s: ReqStep) => {
    const el = document.getElementById(partId(s));
    el?.scrollIntoView({ block: "start" });
    document.getElementById(`${partId(s)}-h`)?.focus();
  };
  const current = REQ_STEPS.find((s) => needs.some((x) => x.step === s));
  const send = () => {
    if (missing) return;
    onSend(toOrder(d, tests, nextId));
    setSent(nextId);
    setStep("sent");
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      send();
    }
  };

  if (step === "print")
    return (
      <PrintStep
        lab={lab}
        d={d}
        tests={tests}
        id={id}
        onClose={onClose}
        onBack={() => setStep(sent ? "sent" : "form")}
      />
    );

  if (step === "sent")
    return (
      <SentStep
        lab={lab}
        d={d}
        tests={tests}
        id={id}
        onClose={onClose}
        onPrint={() => setStep("print")}
        onAnother={() => {
          setD(fresh(d.pt, { ward: d.ward, by: d.by, contact: d.contact }, d.bed));
          setSent(null);
          setStep("form");
        }}
        onOpenOrders={onOpenOrders}
      />
    );

  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={d.pt ? `Lab request · ${d.pt.name}` : "Lab request"}
      submit="Send to the lab"
      missing={missing}
      extra={<Button onClick={() => setStep("print")}>Print the form</Button>}
      onSubmit={send}
    >
      <div className="flex flex-col gap-5" onKeyDown={onKey}>
        <Stepper
          label="Parts of the request"
          onGo={(s) => go(s as ReqStep)}
          steps={REQ_STEPS.map((s) => {
            const left = needs.filter((x) => x.step === s).length;
            return {
              id: s,
              label: REQ_STEP_WORD[s],
              state: !left ? "done" : s === current ? "current" : "todo",
              note: left
                ? `${left} needed`
                : s === "tests"
                  ? plural(tests.length, "test")
                  : "Complete",
            };
          })}
        />
        {dt || lab.dt.offline ? (
          <Banner
            icon={<WifiOffIcon {...ICON} />}
            title="The lab is on paper."
            action={
              <Button size="s" onClick={() => setStep("print")}>
                Print the form
              </Button>
            }
          >
            {dt ? `Downtime since ${dt.from}: ${dt.why}.` : "The lab's computer is offline."} Send
            the printed form with the specimens.
          </Banner>
        ) : null}
        <DialogCols
          asideLabel="What the lab will receive"
          aside={<Aside lab={lab} d={d} tests={tests} id={id} needs={needs} onGo={go} />}
        >
          <div className="flex flex-col gap-5">
            <Part id={partId("patient")} n={1} step="patient" needs={needs}>
              {patients ? (
                <PickField<string>
                  label="Patient"
                  value={d.pt?.key ?? ""}
                  onChange={(k) => set({ pt: ptOf(k), diagnosis: "" })}
                  placeholder="Choose the patient"
                  options={patients.map((k) => ({
                    value: k,
                    label: `${PTS[k]!.name} · ${PTS[k]!.no}`,
                  }))}
                />
              ) : null}
              {d.pt ? (
                <>
                  <PatientInset p={d.pt} />
                  {d.pt.key ? (
                    <TodayRows
                      rows={today}
                      chosen={d.tests}
                      onAdd={(t) => set({ tests: [...d.tests, t] })}
                    />
                  ) : null}
                </>
              ) : (
                <span className="text-cap text-tk-ink-3">
                  Choose the patient first: the form then shows what the lab already holds for them
                  today and the diagnoses on their record.
                </span>
              )}
            </Part>

            <Part
              id={partId("tests")}
              n={2}
              step="tests"
              needs={needs}
              aside={tests.length ? plural(tests.length, "test") : undefined}
            >
              <QuickPicks
                all={all}
                lab={lab}
                chosen={d.tests}
                setChosen={(ids) => set({ tests: ids })}
              />
              <TestSearch
                lab={lab}
                all={all}
                ptKey={d.pt?.key}
                chosen={d.tests}
                setChosen={(ids) => set({ tests: ids })}
                onTransfusion={onTransfusion}
              />
              <ChosenTests
                lab={lab}
                tests={tests}
                ptKey={d.pt?.key}
                sex={sex}
                answers={d.answers}
                onAnswer={(t, q, v) => set({ answers: { ...d.answers, [akey(t, q)]: v } })}
                onRemove={(t) => set({ tests: d.tests.filter((x) => x !== t) })}
                onClear={() => set({ tests: [], answers: {} })}
              />
            </Part>

            <Part id={partId("clinical")} n={3} step="clinical" needs={needs}>
              <ChipPick<ReqUrgency>
                label="Urgency"
                value={d.urgency}
                onChange={(u) =>
                  set({ urgency: u, round: u === "routine" ? d.round : d.round || "now" })
                }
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
              <DxField d={d} dx={dx} onChange={(v) => set({ diagnosis: v })} />
            </Part>

            <Part id={partId("collection")} n={4} step="collection" needs={needs}>
              <div className="grid gap-3 @lg:grid-cols-2">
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
              </div>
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
            </Part>
            <span className="text-cap text-tk-ink-3">
              Questions, tube sharing, the same-day window and check wording are a sample, not
              CSO-signed.
            </span>
          </div>
        </DialogCols>
      </div>
    </FormDialog>
  );
}

/** The working diagnosis: typed, or taken from the patient's record. */
function DxField({ d, dx, onChange }: { d: Draft; dx: ReqDx[]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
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
        onChange={onChange}
      />
      {dx.length ? (
        <ChipPick<string>
          label="From the patient's record"
          value={dx.some((x) => x.text === d.diagnosis) ? d.diagnosis : ""}
          onChange={onChange}
          options={dx.map((x) => ({ value: x.text, label: x.text }))}
          note={`Sources: ${dx.map((x) => x.from).join(" · ")}. Check it still fits before sending.`}
        />
      ) : null}
    </div>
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
  /* The copy is not written back, so the next number is counted here for a second request. */
  const [next, setNext] = useState(lab.pre.nextRq);
  return (
    <RequestDialog
      lab={lab}
      patient={patient}
      defaults={defaults}
      nextId={`RQ-${next}`}
      onClose={onClose}
      onSend={(o) => {
        setNext((n) => n + 1);
        onSent(o);
      }}
    />
  );
}
