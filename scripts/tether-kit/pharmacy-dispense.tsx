/**
 * Dispense (real workspace: /pharmacy/dispense), after the prototype's Dispense: Waiting, Ready to collect, Owed and
 * Handed over. The queue sits beside the prescription. A prescription is one screen: answer the checks, give, owe or
 * hold each line with a batch picked earliest-expiry first and a quantity typed by hand, then check the patient's
 * identity and hand over, with a witness when a line is controlled. Checks are words from the record (an allergy on
 * file, a medicine already taken, a high-risk or controlled medicine, a check raised when it was prescribed). Each line
 * shows its regimen (strength, dose, frequency, duration) from REGIMEN: standard regimens the owner asked the
 * prototype to treat as signed. They are not CSO-signed and nothing checks a dose against them.
 */
import type { Decision, Owed, PlaceId, Rx } from "./pharmacy-data";
import type { Health } from "@/components/tether-kit";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  ArrowLeftIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  HourglassIcon,
  LockIcon,
  PackageCheckIcon,
  PauseIcon,
  PrinterIcon,
} from "lucide-react";

import {
  Avatar,
  Banner,
  Button,
  Checkbox,
  Code,
  cx,
  DrawCheck,
  EASE,
  EmptyState,
  FOCUS,
  ICON,
  Label,
  NUM,
  OFF,
  Chip as Pick,
  RadioGroup,
  RollNumber,
  SearchBox,
  Segments,
  Shake,
  SwapText,
  Tag,
} from "@/components/tether-kit";
import { FormDialog, Inset, Panel, Person, Quiet, Sub, TextField, Views } from "./desk-frame";
import { HOSPITAL, med, medName, NOW, PTS, STAFF, STAGE_WORD } from "./pharmacy-data";
import { usePharm } from "./pharmacy-desk";
import { Flag, FLAG_TEXT } from "./pharmacy-flags";
import { LEAFLET, LEAFLET_MARK } from "./pharmacy-leaflet";
import { FLAG_WORD, INFO } from "./pharmacy-med-info";
import { MedName, Patient, ptLine, Tick, useEarned, WitnessStep } from "./pharmacy-parts";
import { have, live } from "./pharmacy-store-logic";

type View = "waiting" | "ready" | "owed" | "done";
type Lane = "first" | "standard" | "all";
const HERE: PlaceId = "disp";

const STAGE_TAG = {
  to_review: "todo",
  queried: "doing",
  awaiting_cosign: "doing",
  ready: "live",
  done: "done",
} as const;

/* ─── Sample record facts and quantities (invented, like every name and batch in this preview) ─────────── */

interface Facts {
  dob: string;
  phone: string;
  sex: "Female" | "Male";
  /** Village or parish, and district. */
  address: string;
  /** For a child, whether the weight is on the prescription. Never shown as a number in this preview. */
  weight?: "recorded" | "missing";
  allergy?: string;
  pregnant?: boolean;
  taking?: string[];
  takingNote?: string;
  /** Whether the patient (or a child's carer) uses the Tether app; otherwise instructions go by SMS or on paper. */
  app?: boolean;
}
const RECORD: Record<string, Facts> = {
  p1: {
    dob: "14/03/1986",
    phone: "0772 104410",
    sex: "Female",
    address: "Kawempe, Kampala",
    allergy: "Penicillin (rash, 2023)",
    app: true,
  },
  p2: {
    dob: "02/11/1958",
    phone: "0701 553120",
    sex: "Male",
    address: "Nansana, Wakiso",
    taking: ["b"],
    takingNote: "Omeprazole from the medical clinic",
  },
  p3: {
    dob: "21/06/2019",
    phone: "0752 880914",
    sex: "Female",
    address: "Mukono town, Mukono",
    weight: "missing",
    app: true,
  },
  p4: {
    dob: "09/09/1977",
    phone: "0782 310077",
    sex: "Male",
    address: "Ntinda, Kampala",
    app: true,
  },
  p5: {
    dob: "30/01/1994",
    phone: "0703 667205",
    sex: "Female",
    address: "Entebbe, Wakiso",
    pregnant: true,
    app: true,
  },
  p6: {
    dob: "12/12/2020",
    phone: "0774 120556",
    sex: "Male",
    address: "Kira, Wakiso",
    weight: "recorded",
  },
  p7: { dob: "05/05/1969", phone: "0772 905318", sex: "Female", address: "Lugazi, Buikwe" },
  p8: { dob: "18/08/1981", phone: "0756 441902", sex: "Male", address: "Bweyogerere, Wakiso" },
};
/** The working diagnosis on each prescription (invented). Kept hidden until the pharmacist chooses to see it. */
const DIAGNOSIS: Record<string, string> = {
  p1: "Uncomplicated malaria; pain after a closed wrist fracture",
  p2: "Pyelonephritis; dyspepsia",
  p3: "Fever under review; poor appetite",
  p4: "Uncomplicated malaria; gastritis",
  p5: "Hyperemesis gravidarum",
  p6: "Upper respiratory tract infection",
  p7: "Uncomplicated malaria",
  p8: "Renal colic",
};
/** Who wrote each prescription (invented). The real record carries the prescriber's signed identity. */
const PRESCRIBER: Record<string, { name: string; cadre: string; reg: string; ext: string }> = {
  "Medical outpatients": {
    name: "Dr Sarah Nakato",
    cadre: "Medical officer",
    reg: "REG-04471",
    ext: "ext. 214",
  },
  "Ward 4B Medical": {
    name: "Dr Daniel Ochieng",
    cadre: "Senior house officer",
    reg: "REG-05120",
    ext: "ext. 330",
  },
  "Children's outpatients": {
    name: "Dr Ruth Apio",
    cadre: "Medical officer",
    reg: "REG-04892",
    ext: "ext. 118",
  },
  "Ward 6 Surgical": {
    name: "Dr Isaac Kasozi",
    cadre: "Registrar",
    reg: "REG-03307",
    ext: "ext. 402",
  },
};
const prescriberOf = (rx: Rx) =>
  PRESCRIBER[rx.from] ?? { name: "Not recorded", cadre: "", reg: "", ext: "" };
/** The time it was written: "now" (10:40) less the minutes it has waited. */
const writtenAt = (waited: number) => {
  const m = 10 * 60 + 40 - waited;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const ageOf = (dob: string) => {
  const [d, mo, y] = dob.split("/").map(Number);
  let a = 2026 - y!;
  if (mo! > 12 || (mo === 12 && d! > 11)) a -= 1;
  return a;
};
const SMALL = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** A quantity in words, as a controlled-drug prescription writes it: 28 → "twenty-eight". */
const words = (n: number): string =>
  n < 20
    ? SMALL[n]!
    : n < 100
      ? TENS[Math.floor(n / 10)]! + (n % 10 ? `-${SMALL[n % 10]}` : "")
      : `${SMALL[Math.floor(n / 100)]} hundred${n % 100 ? ` and ${words(n % 100)}` : ""}`;

/** Units prescribed on each line, by medicine. A count to pick, not a dose. */
const ASKED: Record<string, number> = { a: 24, b: 28, c: 1, d: 10, e: 30, f: 2, x: 2, y: 1, g: 1 };
const asked = (m: string) => ASKED[m] ?? 1;
const unitOf = (m: string) => INFO[m]?.unit ?? "unit";
const units = (n: number, m: string) =>
  `${n.toLocaleString("en-GB")} ${unitOf(m)}${n === 1 ? "" : "s"}`;
const digits = (v: string) => v.replace(/\D/g, "");

const HOLD_WHY = ["Query the prescriber", "Patient will come back", "Talk to the in-charge"];
const LESS_WHY = ["Partial: owe the rest", "Pack size", "Prescriber agreed"];
const MORE_WHY = ["Pack size", "Prescriber agreed"];
/** What the pharmacist talks through. "How to take it" is written from the line's regimen; the rest come from the
 * patient leaflet in pharmacy-leaflet.ts, assumed signed for the prototype. */
const COUNSEL = [
  "How to take it",
  "Side effects to watch for",
  "If a dose is missed",
  "How to store it",
] as const;
type Topic = (typeof COUNSEL)[number];
type Channel = "app" | "sms" | "print";
const CHANNEL_WORD: Record<Channel, string> = {
  app: "Tether app",
  sms: "SMS",
  print: "Printed sheet",
};
type CounselState = {
  told: Topic[];
  send: Topic[];
  channel: Channel;
  remind: boolean;
  lang: string;
};
const OFTEN_WORDS: Record<string, string> = {
  OD: "once a day",
  BD: "twice a day",
  TDS: "three times a day",
  QDS: "four times a day",
  "12-hourly": "every 12 hours",
  "4-hourly PRN": "every 4 hours, only when needed",
};
/** The regimen in the patient's words. A dose by weight never becomes a number here: the label carries it. */
function howToTake(m: string): string {
  const rg = REGIMEN[m];
  if (!rg) return "Use it as the pharmacist showed you.";
  const often = OFTEN_WORDS[rg.often] ?? rg.often;
  if (rg.route && rg.route !== "PO")
    return `Given by a nurse or doctor, ${often}, for ${rg.long}. Nothing to take at home.`;
  const amount = rg.dose.includes("/kg") ? "The amount on the label" : rg.dose;
  return `${amount} by mouth, ${often}, for ${rg.long}.`;
}
/** Whether dose-time reminders make sense: by mouth, at fixed times. */
const remindable = (m: string) => {
  const rg = REGIMEN[m];
  return !!rg && (!rg.route || rg.route === "PO") && !rg.often.includes("PRN");
};
const LANGS = ["English", "Luganda", "Runyankole", "Swahili", "Other"];
const ASKS = [
  "Change to an alternative",
  "Confirm it should be given",
  "Confirm the quantity",
  "Stop it",
];

/* ─── Checks: words from the record, never a rule's number ─────────────────────────────────────────────── */

type Level = "stop" | "check" | "second" | "info";
interface Check {
  id: string;
  /** The line it is about; none for one about the whole prescription. */
  line?: string;
  level: Level;
  title: string;
  body: string;
}
const LEVEL_WORD: Record<Level, string> = {
  stop: "Stop",
  check: "Check",
  second: "Second check",
  info: "Note",
};
const LEVEL_TONE: Record<Level, Health | null> = {
  stop: "critical",
  check: "caution",
  second: "caution",
  info: null,
};
const OK_WHY: Record<Exclude<Level, "second" | "info">, string[]> = {
  stop: ["Confirmed by phone", "Confirmed in person", "Confirmed in writing"],
  check: [
    "Prescriber aware and confirmed",
    "Benefit outweighs the risk, documented",
    "Counselled the patient",
  ],
};

function checksOf(rx: Rx): Check[] {
  const f = RECORD[rx.pt];
  const out: Check[] = [];
  if (f?.allergy)
    out.push({
      id: `${rx.id}:allergy`,
      level: "check",
      title: `Allergy on record: ${f.allergy}`,
      body: "Confirm none of the lines you give is affected. This preview has no signed allergy groups.",
    });
  if (f?.weight === "missing")
    out.push({
      id: `${rx.id}:weight`,
      level: "check",
      title: "Prescription incomplete: no weight for a child",
      body: "A child's prescription carries the weight. Ask the prescriber to add it before supplying.",
    });
  for (const l of rx.lines) {
    const flags = INFO[l.med]?.flags ?? [];
    if (l.check)
      out.push({
        id: `${rx.id}:${l.id}:rx`,
        line: l.id,
        level: l.check.level,
        title: l.check.title,
        body: `The prescriber saw it and answered: ${l.check.prescriber}.`,
      });
    if (f?.taking?.includes(l.med))
      out.push({
        id: `${rx.id}:${l.id}:dup`,
        line: l.id,
        level: "check",
        title: "Already taking it",
        body: `${f.takingNote ?? medName(l.med)}. Make sure the patient does not take both.`,
      });
    if (flags.includes("high"))
      out.push({
        id: `${rx.id}:${l.id}:high`,
        line: l.id,
        level: "second",
        title: "High-risk medicine",
        body: "A second pharmacist checks the pick before it is handed over.",
      });
    if (med(l.med).controlled)
      out.push({
        id: `${rx.id}:${l.id}:cd`,
        line: l.id,
        level: "info",
        title: "Controlled medicine",
        body: "A witness signs the hand-over, and it goes in the register.",
      });
  }
  return out;
}

/* ─── What is picked on each line; kept while the patient steps away ─────────────────────────────────── */

interface LinePick {
  decision?: Decision;
  batch?: string;
  qty: string;
  why?: string;
  hold?: string;
  others?: boolean;
}
interface Answer {
  why: string;
  who?: string;
}
/** A question put to the prescriber about one check: by message to their Tether queue, or by phone now. */
interface Query {
  ask: string;
  how: "queue" | "phone";
  text: string;
  /** For a call: what the prescriber said. */
  outcome?: "confirmed" | "will_change" | "no_answer";
  waiting: "waits" | "comes_back";
  at: string;
}
const drafts = new Map<string, { picks: Record<string, LinePick>; ack: Record<string, Answer> }>();
const keepDraft = (id: string, picks: Record<string, LinePick>, ack: Record<string, Answer>) =>
  drafts.set(id, { picks, ack });

export const waitingRx = (rx: Rx[]) => rx.filter((r) => r.stage !== "ready" && r.stage !== "done");

/* ─── The page ───────────────────────────────────────────────────────────────────────────────────────── */

export function DispensePage() {
  const { s, view, setView } = usePharm();
  const v = view("dispense", "waiting") as View;
  const [lane, setLane] = useState<Lane>("all");
  const [sel, setSel] = useState<string | null>(null);
  const waiting = waitingRx(s.rx)
    .filter((r) => lane === "all" || r.lane === lane)
    .sort(
      (a, b) =>
        Number(b.stage === "to_review") - Number(a.stage === "to_review") ||
        Number(b.lane === "first") - Number(a.lane === "first") ||
        b.waited - a.waited,
    );
  const allWaiting = waitingRx(s.rx);
  const ready = s.rx.filter((r) => r.stage === "ready");
  const done = s.rx.filter((r) => r.stage === "done");
  const owed = s.owed.filter((o) => !o.closed);
  const items = v === "ready" ? ready : waiting;
  const shown = items.find((r) => r.id === sel) ?? null;
  const first = items[0] ?? null;
  const next = () => {
    const n = waitingRx(s.rx).find((r) => r.stage === "to_review" && r.id !== sel);
    setSel(n ? n.id : null);
  };

  const queue = (
    <Queue
      rows={items}
      current={(shown ?? first)?.id ?? null}
      onOpen={(id) => {
        setSel(id);
        window.scrollTo(0, 0);
      }}
      lane={v === "waiting" ? lane : null}
      onLane={setLane}
      empty={
        v === "ready"
          ? "Nothing waits to be collected. If a patient steps away, their prescription waits here with what you picked."
          : "Nobody is waiting. New prescriptions from the clinics and wards arrive here."
      }
    />
  );
  const work = (rx: Rx) => (
    <RxWork
      key={rx.id}
      rx={rx}
      back={v === "ready" ? "Ready to collect" : "Queue"}
      onBack={() => setSel(null)}
      onDone={next}
    />
  );

  return (
    <>
      <Views
        label="Dispense views"
        value={v}
        onChange={(x) => {
          setView("dispense", x);
          setSel(null);
        }}
        tabs={[
          { value: "waiting", label: "Waiting", count: allWaiting.length },
          { value: "ready", label: "Ready to collect", count: ready.length },
          { value: "owed", label: "Owed", count: owed.length },
          { value: "done", label: "Handed over", count: done.length },
        ]}
        end={
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            As of {NOW.time} · Dispensary · Live
          </span>
        }
      />

      {v === "waiting" || v === "ready" ? (
        <>
          {/* Wide: the queue beside the prescription. Narrow: one or the other. */}
          <div className="hidden items-start gap-4 @5xl:grid @5xl:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
            {queue}
            {(shown ?? first) ? (
              work((shown ?? first)!)
            ) : (
              <EmptyState title="Choose a prescription" body="It opens here, beside the queue." />
            )}
          </div>
          <div className="flex flex-col gap-4 @5xl:hidden">{shown ? work(shown) : queue}</div>
        </>
      ) : null}

      {v === "owed" ? <OwedTable rows={owed} /> : null}
      {v === "done" ? <DoneTable rows={done} /> : null}
    </>
  );
}

/* ─── The queue ──────────────────────────────────────────────────────────────────────────────────────── */

function Queue({
  rows,
  current,
  onOpen,
  lane,
  onLane,
  empty,
}: {
  rows: Rx[];
  current: string | null;
  onOpen: (id: string) => void;
  /** The lane filter, on the waiting queue only. */
  lane: Lane | null;
  onLane: (l: Lane) => void;
  empty: string;
}) {
  return (
    <section aria-label="Prescriptions" className="flex min-w-0 flex-col gap-2">
      {lane ? (
        <Segments
          label="Review lane"
          value={lane}
          onChange={onLane}
          options={[
            { value: "all", label: "All" },
            { value: "first", label: "Review first" },
            { value: "standard", label: "Standard" },
          ]}
        />
      ) : null}
      {rows.length ? (
        <ul className="border-tk-line rounded-ctl divide-tk-line m-0 flex list-none flex-col divide-y border p-0">
          {rows.map((r) => {
            const p = PTS[r.pt]!;
            const on = r.id === current;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  aria-current={on ? "true" : undefined}
                  onClick={() => onOpen(r.id)}
                  className={cx(
                    "ease-tk flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition-colors duration-100 motion-reduce:transition-none",
                    on ? "bg-tk-sunk" : "hover:bg-tk-hover",
                    FOCUS,
                  )}
                >
                  <Avatar name={p.name} size="s" />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <b className="text-ui text-tk-ink truncate font-semibold">{p.name}</b>
                      <span className={cx("text-cap text-tk-ink-3 shrink-0", NUM)}>
                        {r.stage === "ready" ? "Ready" : `${r.waited} min`}
                      </span>
                    </span>
                    <span className="text-cap text-tk-ink-2 truncate">
                      {p.who} · {r.from} · {r.lines.length}{" "}
                      {r.lines.length === 1 ? "medicine" : "medicines"}
                    </span>
                    {r.lane === "first" || r.stage !== "to_review" ? (
                      <span className="mt-0.5 flex flex-wrap gap-1">
                        {r.stage !== "to_review" && r.stage !== "ready" ? (
                          <Tag state={STAGE_TAG[r.stage]}>{STAGE_WORD[r.stage]}</Tag>
                        ) : null}
                        {r.why.map((w) => (
                          <Label key={w}>{w}</Label>
                        ))}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Quiet>{empty}</Quiet>
      )}
    </section>
  );
}

/* ─── One prescription ───────────────────────────────────────────────────────────────────────────────── */

function RxWork({
  rx,
  back,
  onBack,
  onDone,
}: {
  rx: Rx;
  back: string;
  onBack: () => void;
  onDone: () => void;
}) {
  const { s, mut, say, me } = usePharm();
  const p = PTS[rx.pt]!;
  const facts = RECORD[rx.pt];
  const kept = drafts.get(rx.id);
  const [picks, setPicks] = useState<Record<string, LinePick>>(
    () =>
      kept?.picks ??
      Object.fromEntries(
        rx.lines.map((l) => [
          l.id,
          {
            decision: l.decision,
            batch: live(s, l.med, HERE).find((b) => b.units > 0)?.id,
            qty: "",
          },
        ]),
      ),
  );
  const [ack, setAck] = useState<Record<string, Answer>>(() => kept?.ack ?? {});
  const [idMode, setIdMode] = useState<"dob" | "phone">("dob");
  const [idVal, setIdVal] = useState("");
  const [idOk, setIdOk] = useState<boolean | null>(null);
  const [misses, setMisses] = useState(0);
  const [cs, setCs] = useState<CounselState>(() => ({
    told: [],
    send: facts?.app ? ["How to take it"] : [],
    channel: facts?.app ? "app" : "sms",
    remind: false,
    lang: "English",
  }));
  const [labels, setLabels] = useState(true);
  const [witness, setWitness] = useState<string | null>(null);
  const [query, setQuery] = useState<Check | null>(null);
  const [queries, setQueries] = useState<Record<string, Query>>({});
  const upd = (id: string, patch: Partial<LinePick>) =>
    setPicks((x) => ({ ...x, [id]: { ...x[id]!, ...patch } }));

  const editable = rx.stage === "to_review" || rx.stage === "ready";
  const checks = checksOf(rx);
  const giving = rx.lines.filter((l) => picks[l.id]?.decision === "give");
  const anyGive = giving.length > 0;
  const isOpen = (c: Check) =>
    c.level !== "info" && !ack[c.id] && (c.line ? picks[c.line]?.decision === "give" : anyGive);
  const open = checks.filter(isOpen).length;

  const problem = (lineId: string, m: string): string | null => {
    const k = picks[lineId]!;
    if (!k.decision) return null;
    if (k.decision === "hold") return k.hold ? null : "Say why it is held.";
    if (k.decision === "owe") return null;
    const b = s.batches.find((x) => x.id === k.batch);
    const n = Number(digits(k.qty));
    if (!b) return "Choose a batch.";
    if (!n) return "Type or step the quantity you are giving.";
    if (n > b.units)
      return `Only ${units(b.units, m)} in batch ${b.batch}. Choose another batch or give less.`;
    if (n !== asked(m) && !k.why)
      return `Different from the ${units(asked(m), m)} prescribed: say why.`;
    return null;
  };
  const decided = rx.lines.filter((l) => picks[l.id]?.decision && !problem(l.id, l.med));
  const allDecided = decided.length === rx.lines.length;
  const allHeld = rx.lines.every((l) => picks[l.id]?.decision === "hold");
  const needId = rx.lines.some((l) => {
    const d = picks[l.id]?.decision;
    return d === "give" || d === "owe";
  });
  const controlled = giving.filter((l) => med(l.med).controlled);
  const missing = !allDecided
    ? `${rx.lines.length - decided.length} of ${rx.lines.length} lines still to decide`
    : open
      ? `${open} ${open === 1 ? "check" : "checks"} to answer before the hand-over`
      : allHeld
        ? null
        : needId && idOk !== true
          ? "Check the patient's identity to hand over"
          : controlled.length && !witness
            ? "A controlled medicine needs a witness"
            : null;

  const checkId = () => {
    const want = digits(idMode === "dob" ? (facts?.dob ?? "") : (facts?.phone ?? ""));
    const got = digits(idVal);
    const ok = got.length >= 4 && (idMode === "dob" ? got === want : want.endsWith(got));
    setIdOk(ok);
    if (!ok) setMisses((n) => n + 1);
  };

  const handOver = () => {
    const given: { med: string; qty: number; batch: string }[] = [];
    mut((d) => {
      const r = d.rx.find((x) => x.id === rx.id)!;
      const owe = (m: string, qty: number, held?: string) => {
        d.seq += 1;
        d.owed.push({
          id: `o${d.seq}`,
          pt: r.pt,
          med: m,
          group: have(d, m, HERE) > 0 ? "shelf" : "out",
          since: "today",
          qty,
          held,
        });
      };
      for (const l of r.lines) {
        const k = picks[l.id]!;
        l.decision = k.decision;
        if (k.decision === "give") {
          const n = Number(digits(k.qty));
          const b = d.batches.find((x) => x.id === k.batch)!;
          b.units -= n;
          given.push({ med: l.med, qty: n, batch: b.batch });
          if (k.why === LESS_WHY[0] && n < asked(l.med)) owe(l.med, asked(l.med) - n);
        }
        if (k.decision === "owe") owe(l.med, asked(l.med));
        if (k.decision === "hold") owe(l.med, asked(l.med), k.hold);
      }
      r.stage = "done";
      r.doneAt = NOW.time;
      r.by = me;
      r.witness = witness ?? undefined;
      r.given = given;
      d.seq += 1;
      d.audit.unshift({
        id: `a${d.seq}`,
        at: NOW.time,
        today: true,
        who: me,
        cat: controlled.length ? "Controlled drug" : "Stock movement",
        action: "Handed over",
        details: [
          rx.id,
          given.map((g) => `${units(g.qty, g.med)} ${medName(g.med)}`).join(", ") ||
            "Nothing given",
          p.name,
          cs.told.length
            ? `counselled: ${cs.told.join(", ")} (${cs.lang})`
            : `no counselling recorded`,
          cs.send.length && anyGive
            ? `sent by ${CHANNEL_WORD[cs.channel]}: ${cs.send.join(", ")}${cs.remind ? ", dose reminders" : ""}`
            : "no instructions sent",
        ].join(" · "),
        witness,
        tags: witness?.endsWith("(paper)") ? ["paper witness"] : [],
        correctable: true,
      });
    });
    drafts.delete(rx.id);
    say(
      `Handed over to ${p.name}${labels && anyGive ? " · labels sent to the Dispensary label printer" : ""}${
        cs.send.length && anyGive
          ? cs.channel === "print"
            ? " · instruction sheet printed"
            : ` · instructions sent by ${CHANNEL_WORD[cs.channel]}`
          : ""
      }`,
    );
    onDone();
  };
  const putOnHold = () => {
    keepDraft(rx.id, picks, ack);
    mut((d) => {
      const r = d.rx.find((x) => x.id === rx.id)!;
      r.stage = "queried";
      for (const l of r.lines) l.decision = "hold";
    });
    say(`${p.name} is on hold: ${picks[rx.lines[0]!.id]?.hold ?? "held"}`);
    onDone();
  };
  const stepAway = () => {
    keepDraft(rx.id, picks, ack);
    mut((d) => {
      d.rx.find((x) => x.id === rx.id)!.stage = "ready";
    });
    say(`${p.name} moved to Ready to collect, with what you picked`);
    onDone();
  };
  const advance = (words: string) => {
    mut((d) => {
      const r = d.rx.find((x) => x.id === rx.id)!;
      r.stage = "to_review";
      for (const l of r.lines) if (l.decision === "hold") l.decision = undefined;
    });
    drafts.delete(rx.id);
    say(words);
  };
  const by = prescriberOf(rx);
  const holdLines = (c: Check, why: string | undefined) => {
    const lines = c.line ? [c.line] : rx.lines.map((l) => l.id);
    setPicks((x) => {
      const n = { ...x };
      for (const id of lines)
        n[id] = why
          ? { ...n[id]!, decision: "hold", hold: why }
          : { ...n[id]!, decision: undefined };
      return n;
    });
  };
  const logCheck = (action: string, details: string) =>
    mut((d) => {
      d.seq += 1;
      d.audit.unshift({
        id: `a${d.seq}`,
        at: NOW.time,
        today: true,
        who: me,
        cat: "Prescription check",
        action,
        details: `${rx.id} · ${details}`,
        witness: null,
        tags: [],
      });
    });
  const sendQuery = (c: Check, q: Query) => {
    setQuery(null);
    if (q.how === "phone" && q.outcome === "confirmed") {
      setAck((x) => ({ ...x, [c.id]: { why: "Confirmed by phone", who: by.name } }));
      logCheck("Prescriber confirmed by phone", `${c.title} · ${q.ask}`);
      say(`${by.name} confirmed by phone. The check is answered.`);
      return;
    }
    setQueries((x) => ({ ...x, [c.id]: q }));
    holdLines(c, q.waiting === "waits" ? HOLD_WHY[0] : HOLD_WHY[1]);
    logCheck(
      q.how === "phone" ? "Prescriber phoned" : "Query sent to the prescriber",
      `${c.title} · ${q.ask}${q.outcome ? ` · ${q.outcome === "will_change" ? "will change it" : "no answer"}` : ""}`,
    );
    say(
      q.how === "queue"
        ? `Sent to ${by.name}'s queue. The ${c.line ? "line is" : "lines are"} held until they answer.`
        : q.outcome === "will_change"
          ? `${by.name} will change it. The ${c.line ? "line is" : "lines are"} held for the new prescription.`
          : `No answer from ${by.name}. Held; try again or send to their queue.`,
    );
  };
  const replied = (c: Check) => {
    const q = queries[c.id];
    setQueries((x) => {
      const n = { ...x };
      delete n[c.id];
      return n;
    });
    setAck((x) => ({
      ...x,
      [c.id]: { why: `Prescriber answered: ${q?.ask ?? "confirmed"}`, who: by.name },
    }));
    holdLines(c, undefined);
    logCheck("Prescriber answered", `${c.title} · ${q?.ask ?? ""}`);
    say(`${by.name} answered. The ${c.line ? "line is" : "lines are"} open again.`);
  };
  const reopen = (c: Check) =>
    setAck((x) => {
      const n = { ...x };
      delete n[c.id];
      return n;
    });

  return (
    <article aria-label={`Prescription ${rx.id}`} className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 @5xl:hidden">
        <Button
          size="s"
          tone="ghost"
          icon={<ArrowLeftIcon {...ICON} className="size-3.5" />}
          onClick={onBack}
        >
          {back}
        </Button>
      </div>

      <header className="border-tk-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b pb-3">
        <Avatar name={p.name} size="l" />
        <span className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
          <h2 className="text-head text-tk-ink m-0">{p.name}</h2>
          <span className="text-cap text-tk-ink-2">
            {p.who} · <Code>{p.no}</Code> · {rx.from} · <Code>{rx.id}</Code> · waiting {rx.waited}{" "}
            min · {rx.payment}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1.5">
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
              onClick={() => advance(`${rx.id}: the prescriber answered; back in the queue`)}
            >
              Demo: the prescriber answers
            </Button>
          }
        >
          The lines open again when the prescriber answers.
        </Banner>
      ) : rx.stage === "awaiting_cosign" ? (
        <Banner
          title="Awaiting co-sign"
          action={
            <Button size="s" onClick={() => advance(`${rx.id}: co-signed; back in the queue`)}>
              Demo: the senior co-signs
            </Button>
          }
        >
          The prescriber overrode a stop, so a senior co-signs before this can be supplied.
        </Banner>
      ) : null}

      <RxDocument rx={rx} work={{ picks, problem, editable, onChange: upd }} />

      {/* Each check, with its answer. */}
      <ChecksCard
        checks={checks}
        rx={rx}
        picks={picks}
        ack={ack}
        queries={queries}
        editable={editable}
        onAnswer={(c, a) => setAck((x) => ({ ...x, [c.id]: a }))}
        onReopen={reopen}
        onQuery={setQuery}
        onReplied={replied}
      />

      {needId && editable ? (
        <Step n={1} title="Hand over" done={idOk === true && (!controlled.length || !!witness)}>
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-end gap-2">
              <Segments
                label="How to check identity"
                value={idMode}
                onChange={(m) => {
                  setIdMode(m);
                  setIdOk(null);
                  setIdVal("");
                }}
                options={[
                  { value: "dob", label: "Ask date of birth" },
                  { value: "phone", label: "Ask phone number" },
                ]}
              />
              <Shake n={misses}>
                <input
                  className={cx(
                    "border-tk-line-strong bg-tk-surface text-ui text-tk-ink rounded-ctl h-8 w-44 border px-2",
                    FOCUS,
                  )}
                  inputMode="numeric"
                  aria-label={
                    idMode === "dob"
                      ? "Patient's date of birth"
                      : "Last digits of the patient's phone"
                  }
                  placeholder={idMode === "dob" ? "DD/MM/YYYY" : "Last 4 digits"}
                  value={idVal}
                  onChange={(e) => {
                    setIdVal(e.target.value);
                    setIdOk(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") checkId();
                  }}
                />
              </Shake>
              <Button
                size="s"
                disabledReason={digits(idVal).length < 4 ? "Type at least 4 digits" : undefined}
                onClick={checkId}
              >
                Check
              </Button>
              {idOk === true ? (
                <span className="text-cap text-tk-ink inline-flex items-center gap-1">
                  <DrawCheck ring /> <SwapText>Matches the record</SwapText>
                </span>
              ) : idOk === false ? (
                <span className="text-cap text-tk-ink inline-flex items-center gap-1">
                  <CircleAlertIcon {...ICON} className="size-3.5" /> Does not match. Check the name
                  and ask again.
                </span>
              ) : null}
            </div>
            <span className="text-cap text-tk-ink-3">
              Demo hint: the sample record says{" "}
              {idMode === "dob" ? facts?.dob : `…${digits(facts?.phone ?? "").slice(-4)}`}. It stays
              typed, so nobody picks it from a list.
            </span>
            <Counsel
              name={p.name}
              phone={facts?.phone}
              app={!!facts?.app}
              child={p.who === "Child"}
              meds={giving.map((l) => l.med)}
              value={cs}
              onChange={(patch) => setCs((x) => ({ ...x, ...patch }))}
            />
            <Checkbox
              label="Print labels on the Dispensary label printer"
              checked={labels}
              onChange={(e) => setLabels(e.target.checked)}
            />
            {controlled.length ? (
              <WitnessStep
                what={`${controlled.map((l) => medName(l.med)).join(", ")} · ${p.name}`}
                value={witness}
                onChange={setWitness}
              />
            ) : null}
          </div>
        </Step>
      ) : null}

      {editable ? (
        <div className="border-tk-line bg-tk-surface sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t py-3">
          <span className="text-cap text-tk-ink-2 mr-auto min-w-0 flex-1 basis-56">
            <SwapText>
              {missing ?? (allHeld ? "Every line is held." : "Ready to hand over.")}
            </SwapText>
          </span>
          {rx.stage === "to_review" ? (
            <Button tone="ghost" onClick={stepAway}>
              Patient stepped away
            </Button>
          ) : null}
          {allHeld && allDecided ? (
            <Button tone="primary" onClick={putOnHold}>
              Put on hold
            </Button>
          ) : (
            <Button
              tone="primary"
              icon={<CircleCheckIcon {...ICON} className="size-3.5" />}
              disabledReason={missing ?? undefined}
              onClick={handOver}
            >
              Hand over
            </Button>
          )}
        </div>
      ) : null}

      {query ? (
        <QueryDialog
          rx={rx}
          c={query}
          onClose={() => setQuery(null)}
          onSend={(q) => sendQuery(query, q)}
        />
      ) : null}
    </article>
  );
}

/**
 * The prescription as the pharmacist reads it, laid out by what a complete prescription holds (WHO Guide to Good
 * Prescribing; a controlled medicine's quantity also in words): who wrote it and when, who it is for, each medicine
 * by generic name with form, route and total quantity, and the signature. Then a completeness check, one mark per
 * element. Each line's regimen comes from REGIMEN, assumed signed for the prototype.
 */
function DocField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="text-cap text-tk-ink-3">{label}</dt>
      <dd className="text-ui text-tk-ink m-0 min-w-0">{children}</dd>
    </div>
  );
}

type Work = {
  picks: Record<string, LinePick>;
  problem: (lineId: string, m: string) => string | null;
  editable: boolean;
  onChange: (lineId: string, patch: Partial<LinePick>) => void;
};

/**
 * Who wrote it and who it is for, in two short rows. What a pharmacist must always see stays out: allergies,
 * pregnancy, a child's missing weight. The rest opens on request; the diagnosis stays hidden until asked for, and
 * looking is logged.
 */
function PeopleStrip({ rx }: { rx: Rx }) {
  const { mut, me } = usePharm();
  const p = PTS[rx.pt]!;
  const f = RECORD[rx.pt];
  const by = prescriberOf(rx);
  const age = f ? ageOf(f.dob) : null;
  const child = p.who === "Child";
  const [more, setMore] = useState(false);
  const [dx, setDx] = useState(false);
  const showDx = () => {
    setDx(true);
    mut((d) => {
      d.seq += 1;
      d.audit.unshift({
        id: `a${d.seq}`,
        at: NOW.time,
        today: true,
        who: me,
        cat: "Record viewed",
        action: "Diagnosis viewed",
        details: `${rx.id} · ${p.name}`,
        witness: null,
        tags: [],
      });
    });
  };
  const reveal = (on: boolean) =>
    cx(
      "ease-tk grid transition-[grid-template-rows,opacity] duration-250 motion-reduce:transition-none",
      on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
    );
  return (
    <div className="flex flex-col gap-3 px-4 py-3">
      <div className="grid gap-3 @3xl:grid-cols-2">
        <section
          aria-label="Prescribed by"
          className="border-tk-line rounded-ctl flex flex-col gap-2.5 border p-3"
        >
          <span className="text-cap text-tk-ink-3">Prescribed by</span>
          <span className="flex items-center gap-2.5">
            <Avatar name={by.name} size="m" />
            <span className="flex min-w-0 flex-col">
              <b className="text-ui text-tk-ink truncate font-semibold">{by.name}</b>
              <span className="text-cap text-tk-ink-2 truncate">
                {by.cadre || "Cadre not recorded"} · {rx.from}
              </span>
            </span>
          </span>
          <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1.5">
            <DocField label="Registration">
              <Code>{by.reg || "Not recorded"}</Code>
            </DocField>
            <DocField label="Contact">{by.ext || "Not recorded"}</DocField>
          </dl>
        </section>

        <section
          aria-label="Prescribed for"
          className="border-tk-line rounded-ctl flex flex-col gap-2.5 border p-3"
        >
          <span className="flex items-center justify-between gap-2">
            <span className="text-cap text-tk-ink-3">Prescribed for</span>
            <Button size="s" tone="ghost" aria-expanded={more} onClick={() => setMore((x) => !x)}>
              {more ? "Fewer details" : "More details"}
            </Button>
          </span>
          <span className="flex items-center gap-2.5">
            <Avatar name={p.name} size="m" />
            <span className="flex min-w-0 flex-col">
              <b className="text-ui text-tk-ink truncate font-semibold">{p.name}</b>
              <span className={cx("text-cap text-tk-ink-2 truncate", NUM)}>
                <Code>{p.no}</Code> · {age != null ? `${age} y` : "Age not recorded"} ·{" "}
                {f?.sex ?? "Sex not recorded"}
              </span>
            </span>
          </span>
          <span className="flex flex-wrap items-center gap-1">
            {f?.allergy ? (
              <Flag tone="caution">{`Allergy: ${f.allergy}`}</Flag>
            ) : (
              <Label>No allergy recorded</Label>
            )}
            {f?.pregnant ? <Label>Pregnant</Label> : null}
            {child ? (
              f?.weight === "recorded" ? (
                <Label>Weight on the prescription</Label>
              ) : (
                <Flag tone="caution">No weight</Flag>
              )
            ) : null}
          </span>
          <div inert={!more} className={cx(reveal(more), !more && "-mt-2.5")}>
            <div className="min-h-0 overflow-hidden">
              <dl className="border-tk-line m-0 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t pt-2.5">
                <DocField label="Address">{f?.address ?? "Not recorded"}</DocField>
                <DocField label="Phone">{f?.phone ?? "Not recorded"}</DocField>
                <DocField label="Already taking">
                  {f?.taking?.length ? f.taking.map(medName).join(", ") : "Nothing recorded"}
                </DocField>
                <DocField label="Tether app">{f?.app ? "Uses it" : "Not on it"}</DocField>
              </dl>
            </div>
          </div>
        </section>
      </div>

      <section
        aria-label="Diagnosis"
        className="border-tk-line rounded-ctl bg-tk-sunk flex flex-wrap items-center gap-x-3 gap-y-1.5 border px-3 py-2"
      >
        <LockIcon {...ICON} className="text-tk-ink-3 size-3.5 shrink-0" />
        <span className="text-cap text-tk-ink-2 shrink-0 font-semibold">Diagnosis</span>
        <span className="flex min-w-0 flex-1 basis-48 items-center">
          {dx ? (
            <span className="text-ui text-tk-ink animate-tk-swap motion-reduce:animate-none">
              {DIAGNOSIS[rx.pt] ?? "Not on the prescription"}
            </span>
          ) : (
            <span className="text-cap text-tk-ink-3">
              Hidden. Open it when it helps the check; looking is recorded.
            </span>
          )}
        </span>
        <Button
          size="s"
          tone="ghost"
          aria-expanded={dx}
          onClick={() => (dx ? setDx(false) : showDx())}
        >
          {dx ? "Hide" : "Show"}
        </Button>
      </section>
    </div>
  );
}

function RxDocument({ rx, work }: { rx: Rx; work: Work }) {
  const p = PTS[rx.pt]!;
  const f = RECORD[rx.pt];
  const by = prescriberOf(rx);
  const child = p.who === "Child";
  const items: { label: string; ok: boolean; note?: string }[] = [
    { label: "Prescriber, cadre and registration", ok: !!by.reg },
    { label: "Date and time", ok: true },
    { label: "Patient name, age, sex and address", ok: !!f },
    ...(child
      ? [
          {
            label: "Weight, for a child",
            ok: f?.weight === "recorded",
            note: f?.weight === "recorded" ? undefined : "Missing",
          },
        ]
      : []),
    { label: "Generic name, form and route", ok: true },
    {
      label: "Strength, dose, frequency and duration",
      ok: rx.lines.every((l) => REGIMEN[l.med] || !INFO[l.med]?.route),
    },
    {
      label: rx.lines.some((l) => med(l.med).controlled)
        ? "Total quantity, in figures and words"
        : "Total quantity",
      ok: true,
    },
    { label: "Prescriber's signature", ok: !!by.reg },
  ];
  const missing = items.filter((x) => !x.ok).length;
  const decidedN = rx.lines.filter(
    (l) => work.picks[l.id]?.decision && !work.problem(l.id, l.med),
  ).length;
  return (
    <section
      aria-label={`Prescription ${rx.id}`}
      className="border-tk-line rounded-card bg-tk-surface flex flex-col border"
    >
      <header className="border-tk-line flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-4 py-2.5">
        <span className="text-head text-tk-ink font-display font-semibold" aria-hidden>
          Rx
        </span>
        <span className="text-ui text-tk-ink font-semibold">
          Prescription <Code>{rx.id}</Code>
        </span>
        <span className={cx("text-cap text-tk-ink-2", NUM)}>
          Written Friday 11 December 2026, {writtenAt(rx.waited)} · {rx.from}
        </span>
        <span className="ml-auto">
          {missing ? (
            <Flag tone="caution">{`${missing} missing`}</Flag>
          ) : (
            <span className="text-cap text-tk-ink inline-flex items-center gap-1">
              <CircleCheckIcon {...ICON} className="size-3.5" /> Complete
            </span>
          )}
        </span>
      </header>

      <PeopleStrip rx={rx} />

      <section aria-label="Medicines" className="border-tk-line border-t">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-3 pb-2">
          <span className="text-cap text-tk-ink-2 font-semibold">Medicines</span>
          {work.editable ? (
            <span className={cx("text-cap text-tk-ink-3", NUM)}>
              <RollNumber value={decidedN} /> of {rx.lines.length} decided
            </span>
          ) : null}
          <span className="text-cap text-tk-ink-3 ml-auto">
            Regimens assumed signed for the prototype
          </span>
        </div>
        <div
          aria-hidden
          className="text-cap text-tk-ink-3 border-tk-line hidden border-y px-4 py-1.5 @3xl:grid @3xl:grid-cols-[1.5rem_minmax(0,1.4fr)_minmax(0,1fr)_6.5rem_minmax(0,1.3fr)] @3xl:gap-x-4"
        >
          <span>#</span>
          <span>Generic name</span>
          <span>Form and route</span>
          <span className="text-right">Total quantity</span>
          <span>Supply</span>
        </div>
        <ol className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
          {rx.lines.map((l, n) => (
            <MedLine
              key={l.id}
              n={n + 1}
              med={l.med}
              pick={work.picks[l.id]!}
              problem={work.problem(l.id, l.med)}
              editable={work.editable}
              onChange={(patch) => work.onChange(l.id, patch)}
            />
          ))}
        </ol>
      </section>

      <footer className="border-tk-line flex flex-col gap-2 border-t px-4 py-3">
        <span className="text-cap text-tk-ink-2">
          Signed electronically by <b className="text-tk-ink font-semibold">{by.name}</b>
          {by.reg ? (
            <>
              {" "}
              (<Code>{by.reg}</Code>)
            </>
          ) : null}{" "}
          at {writtenAt(rx.waited)}
          {rx.lines.some((l) => med(l.med).controlled)
            ? " · controlled lines also on the paper register copy"
            : ""}
        </span>
        <ul
          aria-label="What a complete prescription holds"
          className="m-0 flex list-none flex-wrap gap-x-3 gap-y-1 p-0"
        >
          {items.map((x) => (
            <li key={x.label} className="text-cap inline-flex items-center gap-1">
              {x.ok ? (
                <CircleCheckIcon {...ICON} className={cx(FLAG_TEXT.ok, "size-3")} />
              ) : (
                <CircleAlertIcon {...ICON} className="text-tk-ink size-3" />
              )}
              <span className={x.ok ? FLAG_TEXT.ok : "text-tk-ink font-semibold"}>
                {x.label}
                {x.note ? ` · ${x.note}` : ""}
                <span className="sr-only">{x.ok ? ": present" : ": missing"}</span>
              </span>
            </li>
          ))}
        </ul>
      </footer>
    </section>
  );
}

function Step({
  n,
  title,
  done,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="border-tk-line flex gap-3 border-t pt-3">
      <span
        aria-hidden
        className={cx(
          "text-cap flex size-6 shrink-0 items-center justify-center rounded-full border font-semibold",
          done ? "bg-tk-ink text-tk-surface border-tk-ink" : "border-tk-line-strong text-tk-ink-2",
        )}
      >
        {done ? <CheckIcon {...ICON} className="size-3.5" /> : n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">
          {title}
          {done ? <span className="sr-only"> (done)</span> : null}
        </h3>
        {children}
      </div>
    </section>
  );
}

/**
 * Every check on the prescription in one card, sorted by what still needs doing: to answer (including those waiting
 * on the prescriber), then answered or not given today, then notes. A row's answer opens under it.
 */
function ChecksCard({
  checks,
  rx,
  picks,
  ack,
  queries,
  editable,
  onAnswer,
  onReopen,
  onQuery,
  onReplied,
}: {
  checks: Check[];
  rx: Rx;
  picks: Record<string, LinePick>;
  ack: Record<string, Answer>;
  queries: Record<string, Query>;
  editable: boolean;
  onAnswer: (c: Check, a: Answer) => void;
  onReopen: (c: Check) => void;
  onQuery: (c: Check) => void;
  onReplied: (c: Check) => void;
}) {
  const notGiven = (c: Check) => {
    const d = c.line ? picks[c.line]?.decision : undefined;
    return d === "owe" || d === "hold";
  };
  const notes = checks.filter((c) => c.level === "info");
  const real = checks.filter((c) => c.level !== "info");
  const todo = real.filter((c) => !ack[c.id] && (!notGiven(c) || queries[c.id]));
  const done = real.filter((c) => !todo.includes(c));
  const groups: [string, Check[]][] = [
    ["To answer", todo],
    ["Answered, or not given today", done],
    ["For your information", notes],
  ];
  const row = (c: Check) => (
    <CheckRow
      key={c.id}
      c={c}
      rx={rx}
      answer={ack[c.id]}
      query={queries[c.id]}
      lineDecision={c.line ? picks[c.line]?.decision : undefined}
      editable={editable}
      onAnswer={(a) => onAnswer(c, a)}
      onReopen={() => onReopen(c)}
      onQuery={() => onQuery(c)}
      onReplied={() => onReplied(c)}
    />
  );
  return (
    <section
      aria-label="Checks before supply"
      className="border-tk-line rounded-card bg-tk-surface flex flex-col border"
    >
      <header className="border-tk-line flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-4 py-2.5">
        <h3 className="text-ui text-tk-ink m-0 font-semibold">Checks before supply</h3>
        {real.length ? (
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            <RollNumber value={real.length - todo.length} /> of {real.length} answered
          </span>
        ) : null}
        <span className="text-cap ml-auto">
          {!real.length ? (
            <span className="text-tk-ink-3">Nothing raised</span>
          ) : todo.length ? (
            <Flag tone="caution">{`${todo.length} to answer`}</Flag>
          ) : (
            <span className="text-tk-ink inline-flex items-center gap-1">
              <CircleCheckIcon {...ICON} className="size-3.5" /> All answered
            </span>
          )}
        </span>
      </header>
      {todo.length ? (
        <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-b p-0">
          {todo.map(row)}
        </ul>
      ) : null}
      {groups
        .slice(1)
        .map(([title, list]) =>
          list.length ? <Folded key={title} title={title} rows={list.map(row)} /> : null,
        )}
      <p className="text-cap text-tk-ink-3 m-0 px-4 py-2">
        No signed interaction pairs or dose checks in this preview: no flag does not mean no
        problem.
      </p>
    </section>
  );
}

/** A group of settled checks, folded to one line until asked for. */
function Folded({ title, rows }: { title: string; rows: ReactNode[] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-tk-line flex flex-col border-b">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((x) => !x)}
        className={cx(
          "text-cap text-tk-ink-2 hover:text-tk-ink flex items-center gap-1.5 px-4 py-2 text-left",
          FOCUS,
        )}
      >
        <ChevronDownIcon
          {...ICON}
          className={cx(
            "ease-tk size-3.5 transition-transform duration-150 motion-reduce:transition-none",
            open ? "rotate-0" : "-rotate-90",
          )}
        />
        {title}
        <span className={cx("text-tk-ink-3", NUM)}>{rows.length}</span>
      </button>
      <div
        inert={!open}
        className={cx(
          "ease-tk grid transition-[grid-template-rows,opacity] duration-250 motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="divide-tk-line border-tk-line m-0 flex list-none flex-col divide-y border-t p-0">
            {rows}
          </ul>
        </div>
      </div>
    </div>
  );
}

function CheckRow({
  c,
  rx,
  answer,
  query,
  lineDecision,
  editable,
  onAnswer,
  onReopen,
  onQuery,
  onReplied,
}: {
  c: Check;
  rx: Rx;
  answer?: Answer;
  query?: Query;
  lineDecision?: Decision;
  editable: boolean;
  onAnswer: (a: Answer) => void;
  onReopen: () => void;
  onQuery: () => void;
  onReplied: () => void;
}) {
  const { me } = usePharm();
  const [open, setOpen] = useState(false);
  const line = c.line ? rx.lines.find((l) => l.id === c.line) : undefined;
  const notGiven = (lineDecision === "owe" || lineDecision === "hold") && !query;
  const others = STAFF.filter((x) => x.role === "Pharmacist" && x.name !== me);
  const by = prescriberOf(rx);
  const canAnswer = editable && !answer && !notGiven && !query && c.level !== "info";
  /* An answer kept from before the prescription was reopened stands still; only a new one draws. */
  const earned = useEarned(!!answer);
  const options =
    c.level === "second"
      ? others.map((o) => ({ why: "Second check done", who: o.name, label: o.name }))
      : c.level === "info"
        ? []
        : OK_WHY[c.level].map((w) => ({ why: w, who: undefined, label: w }));
  const actions = (
    <>
      <Button size="s" tone="ghost" aria-expanded={open} onClick={() => setOpen((x) => !x)}>
        {c.level === "stop"
          ? "Prescriber confirmed"
          : c.level === "second"
            ? "Second check done"
            : "Checked, give it"}
      </Button>
      {c.level !== "second" ? (
        <Button size="s" onClick={onQuery}>
          Talk to the prescriber
        </Button>
      ) : null}
    </>
  );
  if (!query && (answer || notGiven || c.level === "info")) {
    return (
      <li className="text-cap flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-1.5">
        {answer ? <Tick earned={earned} className="size-3" /> : null}
        <Label>{line ? medName(line.med) : "Whole prescription"}</Label>
        <b className="text-tk-ink font-semibold">{c.title}</b>
        {answer ? (
          <>
            <span className="text-tk-ink">{answer.why}</span>
            {answer.who ? <Person name={answer.who} /> : null}
            <span className="text-tk-ink-3">by {me}</span>
            {editable ? (
              <Button size="s" tone="ghost" onClick={onReopen} className="ml-auto">
                Undo
              </Button>
            ) : null}
          </>
        ) : notGiven ? (
          <span className="text-tk-ink-3">
            Line {lineDecision === "hold" ? "held" : "owed"}: nothing to answer today
          </span>
        ) : (
          <span className="text-tk-ink-3">{c.body}</span>
        )}
      </li>
    );
  }
  return (
    <li className="grid grid-cols-1 gap-x-4 gap-y-1.5 px-4 py-2 @xl:grid-cols-[6rem_minmax(0,1fr)] @3xl:grid-cols-[6rem_minmax(0,1fr)_auto]">
      <span className="flex items-start pt-0.5">
        <Flag tone={answer || notGiven || c.level === "info" ? null : LEVEL_TONE[c.level]}>
          {LEVEL_WORD[c.level]}
        </Flag>
      </span>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-1.5">
          {line ? <Label>{medName(line.med)}</Label> : <Label>Whole prescription</Label>}
          <b className="text-ui text-tk-ink font-semibold">{c.title}</b>
        </span>
        <span className="text-cap text-tk-ink-2">{c.body}</span>

        {answer ? (
          <span className="text-cap text-tk-ink flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <Tick earned={earned} className="size-3" /> {answer.why}
            </span>
            {answer.who ? <Person name={answer.who} /> : null}
            <span className="text-tk-ink-3">recorded by {me}</span>
            {editable ? (
              <Button size="s" tone="ghost" onClick={onReopen}>
                Undo
              </Button>
            ) : null}
          </span>
        ) : query ? (
          <div className="bg-tk-sunk rounded-ctl flex flex-col gap-1.5 px-3 py-2">
            <span className="text-cap text-tk-ink-2 flex flex-wrap items-center gap-1.5">
              <Tag state="doing">Waiting for the prescriber</Tag>
              {query.how === "queue" ? "Sent to the queue of" : "Phoned"}
              <Person name={by.name} />
              <span className={NUM}>at {query.at}</span>
            </span>
            <span className="text-cap text-tk-ink">&ldquo;{query.text}&rdquo;</span>
            <span className="text-cap text-tk-ink-3">
              {query.how === "phone"
                ? query.outcome === "will_change"
                  ? "They will change the prescription."
                  : "No answer yet."
                : "Not read yet."}{" "}
              {query.waiting === "waits"
                ? "The patient is waiting."
                : "The patient will come back."}{" "}
              The {line ? "line is" : "lines are"} held.
            </span>
            {editable ? (
              <span className="flex flex-wrap gap-1.5">
                <Button size="s" onClick={onReplied}>
                  Demo: the prescriber answers
                </Button>
                <Button size="s" tone="ghost" onClick={onQuery}>
                  {query.how === "queue" ? "Phone instead" : "Try again"}
                </Button>
              </span>
            ) : null}
          </div>
        ) : notGiven ? (
          <span className="text-cap text-tk-ink-3">
            Line {lineDecision === "hold" ? "held" : "owed"}: not given today, so nothing to answer
            now.
          </span>
        ) : null}

        {canAnswer ? <span className="flex flex-wrap gap-1.5 @3xl:hidden">{actions}</span> : null}
        <div
          inert={!(open && canAnswer)}
          className={cx(
            "ease-tk grid transition-[grid-template-rows,opacity] duration-250 motion-reduce:transition-none",
            open && canAnswer ? "grid-rows-[1fr] opacity-100" : "-mt-1.5 grid-rows-[0fr] opacity-0",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              role="group"
              aria-label={`Answer: ${c.title}`}
              className="bg-tk-sunk rounded-ctl flex flex-col gap-1.5 px-3 py-2"
            >
              <span className="text-cap text-tk-ink-2">
                {c.level === "second" ? "Who checked the pick" : "Why it is safe to give"}
              </span>
              <span className="flex flex-wrap gap-1">
                {options.map((o) => (
                  <Pick
                    key={o.label}
                    selected={false}
                    onClick={() => {
                      onAnswer({ why: o.why, who: o.who });
                      setOpen(false);
                    }}
                  >
                    {o.label}
                  </Pick>
                ))}
              </span>
            </div>
          </div>
        </div>
      </div>
      {canAnswer ? <span className="hidden items-start gap-1.5 @3xl:flex">{actions}</span> : null}
    </li>
  );
}

/**
 * Counselling, and what goes home with the patient. Each topic is ticked when it is talked through and, separately,
 * when it is sent: to the Tether app, by SMS, or on a printed sheet. "How to take it" is written from the regimen in
 * plain words; the other topics come from the signed patient leaflet, which this preview does not hold.
 */
function Counsel({
  name,
  phone,
  app,
  child,
  meds,
  value: v,
  onChange,
}: {
  name: string;
  phone?: string;
  app: boolean;
  child: boolean;
  meds: string[];
  value: CounselState;
  onChange: (patch: Partial<CounselState>) => void;
}) {
  const flip = (k: "told" | "send", t: Topic) =>
    onChange({ [k]: v[k].includes(t) ? v[k].filter((x) => x !== t) : [...v[k], t] });
  const canRemind = v.channel === "app" && meds.some(remindable);
  const to =
    v.channel === "print"
      ? "Printed now, handed over with the medicines"
      : `${child ? "Carer's" : `${name.split(" ")[0]}'s`} ${v.channel === "app" ? "Tether app" : "phone"}${
          phone ? ` · …${digits(phone).slice(-3)}` : ""
        }`;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <Sub>Counselling and instructions</Sub>
        <div role="group" aria-label="Send instructions by" className="flex flex-wrap gap-1">
          {(["app", "sms", "print"] as const).map((c) => (
            <Pick
              key={c}
              selected={v.channel === c}
              disabledReason={
                c === "app" && !app ? "Not on the Tether app: send by SMS" : undefined
              }
              onClick={() => onChange({ channel: c, remind: c === "app" ? v.remind : false })}
            >
              {CHANNEL_WORD[c]}
            </Pick>
          ))}
        </div>
      </div>

      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="border-tk-line rounded-ctl flex flex-col border">
          <div
            aria-hidden
            className="text-cap text-tk-ink-3 border-tk-line grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem] gap-x-2 border-b px-3 py-1.5"
          >
            <span>Topic</span>
            <span className="text-center">Told</span>
            <span className="text-center">Send</span>
          </div>
          <ul className="divide-tk-line m-0 flex list-none flex-col divide-y p-0">
            {COUNSEL.map((t) => (
              <li
                key={t}
                className="grid grid-cols-[minmax(0,1fr)_3.5rem_3.5rem] items-center gap-x-2 px-3 py-2"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-ui text-tk-ink">{t}</span>
                  <span className="text-cap text-tk-ink-3">
                    {t === "How to take it"
                      ? "From the regimen"
                      : "From the leaflet, assumed signed"}
                  </span>
                </span>
                <span className="flex justify-center">
                  <input
                    type="checkbox"
                    aria-label={`${t}: told in person`}
                    checked={v.told.includes(t)}
                    onChange={() => flip("told", t)}
                    className={cx("size-4", FOCUS)}
                  />
                </span>
                <span className="flex justify-center">
                  <input
                    type="checkbox"
                    aria-label={`${t}: send by ${CHANNEL_WORD[v.channel]}`}
                    checked={v.send.includes(t)}
                    onChange={() => flip("send", t)}
                    className={cx("size-4", FOCUS)}
                  />
                </span>
              </li>
            ))}
          </ul>
          <div className="border-tk-line flex flex-col gap-2 border-t px-3 py-2.5">
            <Checkbox
              label="Dose reminders in the app at each dose time"
              checked={v.remind}
              disabled={!canRemind}
              onChange={(e) => onChange({ remind: e.target.checked })}
            />
            {!canRemind ? (
              <span className="text-cap text-tk-ink-3">
                {v.channel !== "app"
                  ? "Reminders need the Tether app."
                  : "Only for medicines by mouth at fixed times."}
              </span>
            ) : null}
            <div role="group" aria-label="Language" className="flex flex-wrap items-center gap-1">
              <span className="text-cap text-tk-ink-2 mr-1">Language</span>
              {LANGS.map((c) => (
                <Pick key={c} selected={v.lang === c} onClick={() => onChange({ lang: c })}>
                  {c}
                </Pick>
              ))}
            </div>
          </div>
        </div>

        <section
          aria-label="What the patient receives"
          className="border-tk-line rounded-card bg-tk-sunk flex min-w-0 flex-col gap-2.5 border p-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="text-cap text-tk-ink-2 font-semibold">What they receive</span>
            <span className="text-cap text-tk-ink-3">{to}</span>
          </div>
          {!meds.length ? (
            <p className="text-cap text-tk-ink-3 m-0">Nothing given yet: decide the lines above.</p>
          ) : !v.send.length ? (
            <p className="text-cap text-tk-ink-3 m-0">Nothing ticked to send.</p>
          ) : (
            <div className="border-tk-line rounded-card bg-tk-surface flex flex-col border">
              <div className="border-tk-line flex items-center gap-2 border-b px-3 py-2">
                <span
                  aria-hidden
                  className="bg-tk-ink text-tk-surface rounded-ctl text-cap flex size-7 items-center justify-center font-semibold"
                >
                  Rx
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ui text-tk-ink font-semibold">Pharmacy, {HOSPITAL}</span>
                  <span className="text-cap text-tk-ink-3">
                    {CHANNEL_WORD[v.channel]} · today at {NOW.time}
                  </span>
                </span>
              </div>
              <p className="text-ui text-tk-ink m-0 px-3 pt-2.5">
                {child
                  ? "Hello. These are the medicines for your child"
                  : `Hello ${name.split(" ")[0]}. These are your medicines`}{" "}
                from today.
              </p>
              <ol
                tabIndex={0}
                aria-label="Medicines in the message, scrolls"
                className={cx(
                  "m-0 flex max-h-80 list-none flex-col gap-2 overflow-y-auto overscroll-contain p-3",
                  FOCUS,
                )}
              >
                {meds.map((m) => (
                  <MessageMed key={m} m={m} send={v.send} remind={v.remind} />
                ))}
              </ol>
              <p className="text-cap text-tk-ink-3 border-tk-line m-0 border-t px-3 py-2">
                Questions? Call the Dispensary, or reply here.
              </p>
            </div>
          )}
          {v.lang !== "English" && v.send.length ? (
            <span className="text-cap text-tk-ink-3">
              Sent in {v.lang === "Other" ? "the language they choose" : v.lang} from the signed
              translation; shown here in English.
            </span>
          ) : null}
        </section>
      </div>
    </div>
  );
}

/** Reminder times the app starts with for a fixed schedule; the patient can move them in the app. */
const REMIND_AT: Record<string, string[]> = {
  OD: ["08:00"],
  BD: ["08:00", "20:00"],
  TDS: ["07:00", "14:00", "21:00"],
  QDS: ["06:00", "12:00", "18:00", "22:00"],
  "12-hourly": ["08:00", "20:00"],
};

/** One medicine as the patient sees it: what it is, then how much, when and for how long, then the rest. */
function MessageMed({ m, send, remind }: { m: string; send: Topic[]; remind: boolean }) {
  const rg = REGIMEN[m];
  const mm = med(m);
  const atClinic = !!rg?.route && rg.route !== "PO";
  const facts: [string, string][] = rg
    ? [
        [
          "How much",
          atClinic ? "Given to you" : rg.dose.includes("/kg") ? "As on the label" : rg.dose,
        ],
        ["When", (OFTEN_WORDS[rg.often] ?? rg.often).replace(/^./, (c) => c.toUpperCase())],
        ["How long", rg.long],
      ]
    : [];
  const leaflet = COUNSEL.filter((t) => t !== "How to take it" && send.includes(t));
  const text = LEAFLET[m];
  const times = remind && remindable(m) && rg ? (REMIND_AT[rg.often] ?? []) : [];
  return (
    <li className="border-tk-line rounded-ctl flex shrink-0 flex-col border">
      <div className="flex flex-col px-3 pt-2 pb-1.5">
        <b className="text-ui text-tk-ink font-semibold">{medName(m)}</b>
        <span className="text-cap text-tk-ink-3">
          {mm.form.charAt(0).toUpperCase() + mm.form.slice(1)}
          {rg ? ` · ${rg.strength}` : ""}
        </span>
      </div>
      {send.includes("How to take it") ? (
        rg ? (
          <>
            <span className="sr-only">{howToTake(m)}</span>
            <dl
              aria-hidden
              className="border-tk-line divide-tk-line m-0 grid grid-cols-3 divide-x border-y"
            >
              {facts.map(([k, val]) => (
                <div key={k} className="flex min-w-0 flex-col px-3 py-1.5">
                  <dt className="text-cap text-tk-ink-3">{k}</dt>
                  <dd className={cx("text-ui text-tk-ink m-0 font-semibold", NUM)}>{val}</dd>
                </div>
              ))}
            </dl>
            {atClinic ? (
              <span className="text-cap text-tk-ink-2 px-3 pt-1.5">
                A nurse or doctor gives it. Nothing to take at home.
              </span>
            ) : null}
          </>
        ) : (
          <span className="text-cap text-tk-ink-2 px-3">{howToTake(m)}</span>
        )
      ) : null}
      {times.length ? (
        <div className="flex flex-wrap items-center gap-1 px-3 pt-2">
          <span className="text-cap text-tk-ink-2 mr-1">Reminders</span>
          {times.map((t) => (
            <span
              key={t}
              className={cx(
                "border-tk-line rounded-mark text-cap text-tk-ink border px-1.5 py-0.5",
                NUM,
              )}
            >
              {t}
            </span>
          ))}
          <span className="text-cap text-tk-ink-3">for {rg!.long}, can be moved in the app</span>
        </div>
      ) : null}
      {leaflet.length ? (
        <div className="flex flex-col gap-1.5 px-3 pt-2">
          <dl className="m-0 flex flex-col gap-1.5">
            {leaflet.map((t) => (
              <div key={t} className="flex flex-col gap-0.5">
                <dt className="text-cap text-tk-ink-2 font-semibold">{t}</dt>
                <dd className="text-cap text-tk-ink m-0">
                  {text ? text[t as keyof typeof text] : <Slot>Signed leaflet text</Slot>}
                </dd>
              </div>
            ))}
          </dl>
          {text ? <span className="text-cap text-tk-ink-3">{LEAFLET_MARK}.</span> : null}
        </div>
      ) : null}
      <span className="pb-2" />
    </li>
  );
}

/**
 * The regimen on each line, written as a prescriber writes it. Standard regimens the owner asked the prototype to
 * assume are signed (not CSO-signed); a child's paracetamol is by weight. Quantities above match them.
 */
type Regimen = { route?: string; strength: string; dose: string; often: string; long: string };
const REGIMEN: Record<string, Regimen> = {
  a: { strength: "20/120 mg tablet", dose: "4 tablets", often: "BD", long: "3 days" },
  b: { strength: "20 mg capsule", dose: "20 mg", often: "OD", long: "28 days" },
  c: { strength: "120 mg/5 mL syrup", dose: "15 mg/kg", often: "QDS", long: "3 days" },
  d: { route: "IV", strength: "40 mg/mL, 2 mL vial", dose: "5 mg/kg", often: "OD", long: "2 days" },
  e: { strength: "tablet", dose: "1 tablet", often: "OD", long: "30 days" },
  f: { route: "IV", strength: "0.9%, 1 L bag", dose: "1 L", often: "12-hourly", long: "1 day" },
  x: {
    route: "IV",
    strength: "10 mg/mL ampoule",
    dose: "5 mg",
    often: "4-hourly PRN",
    long: "1 day",
  },
  y: {
    route: "IM",
    strength: "50 mg/mL ampoule",
    dose: "50 mg",
    often: "4-hourly PRN",
    long: "1 day",
  },
};

/** How a route is written on a prescription line. */
const SIG_ROUTE: Record<string, string> = {
  Oral: "PO",
  Injection: "Inj",
  "IV infusion": "IV",
};

/** An empty place on the prescription line for a value the signed record holds; never a number in the preview. */
const Slot = ({ children }: { children: string }) => (
  <span
    aria-hidden
    title="On the signed record"
    className="border-tk-line-strong rounded-mark text-tk-ink-3 inline-flex h-5 items-center border border-dashed px-1.5"
  >
    {children}
  </span>
);

const SUPPLY: {
  value: "give" | "owe" | "hold";
  label: string;
  Icon: typeof PackageCheckIcon;
  then: string;
}[] = [
  {
    value: "give",
    label: "Give",
    Icon: PackageCheckIcon,
    then: "Pick the batch and count it out below.",
  },
  {
    value: "owe",
    label: "Owe",
    Icon: HourglassIcon,
    then: "Goes to Owed; the patient comes back for it.",
  },
  { value: "hold", label: "Hold", Icon: PauseIcon, then: "Nothing is given. Say why below." },
];

/** Give, owe or hold, as one joined choice with what happens next written under it. */
function SupplyChoice({
  name,
  value,
  giveOff,
  onChange,
}: {
  name: string;
  value?: Decision;
  giveOff?: string;
  onChange: (d: "give" | "owe" | "hold") => void;
}) {
  const now = SUPPLY.find((o) => o.value === value);
  return (
    <span className="flex flex-col gap-1">
      <span
        role="radiogroup"
        aria-label={`Decision for ${name}`}
        className="rounded-ctl bg-tk-sunk border-tk-line inline-flex w-fit max-w-full items-center gap-0.5 border p-0.5"
      >
        {SUPPLY.map(({ value: v, label, Icon }) => {
          const on = v === value;
          const off = v === "give" ? giveOff : undefined;
          return (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={on}
              aria-disabled={off ? true : undefined}
              title={off}
              onClick={off ? undefined : () => onChange(v)}
              className={cx(
                "rounded-mark text-ui inline-flex h-8 items-center gap-1.5 px-3 font-medium",
                FOCUS,
                EASE,
                OFF,
                on
                  ? "bg-tk-surface text-tk-ink ring-tk-line-strong shadow-xs ring-1"
                  : "text-tk-ink-2 enabled:hover:text-tk-ink",
              )}
            >
              <Icon {...ICON} className="size-3.5" />
              {label}
              {off ? <span className="sr-only">. {off}</span> : null}
            </button>
          );
        })}
      </span>
      <span className="text-cap text-tk-ink-3">
        <SwapText>{now ? now.then : (giveOff ?? "Choose one.")}</SwapText>
      </span>
    </span>
  );
}

/** One medicine on the prescription, worked where it is read: what was written, then give, owe or hold, and for a
 * give the batch and the quantity, opened right under the line. */
function MedLine({
  n: no,
  med: m,
  pick: k,
  problem,
  editable,
  onChange,
}: {
  n: number;
  med: string;
  pick: LinePick;
  problem: string | null;
  editable: boolean;
  onChange: (patch: Partial<LinePick>) => void;
}) {
  const { s } = usePharm();
  const here = have(s, m, HERE);
  const store = have(s, m, "store");
  const batches = live(s, m, HERE).filter((b) => b.units > 0);
  const shownBatches = k.others ? batches : batches.filter((b) => b.id === k.batch);
  const i = INFO[m];
  const mm = med(m);
  const q = asked(m);
  const rg = REGIMEN[m];
  const n = Number(digits(k.qty));
  const done = !!k.decision && !problem;
  const decisionWord =
    k.decision === "give"
      ? "Give"
      : k.decision === "owe"
        ? "Owe"
        : k.decision === "hold"
          ? "Hold"
          : "No decision yet";
  const open = editable && (k.decision === "give" || k.decision === "hold");
  /* Decided on arrival (from the record or a kept draft) is a still tick; deciding it here draws one. */
  const earned = useEarned(editable && done);
  return (
    <li className="flex flex-col gap-2.5 px-4 py-3">
      <div className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 @3xl:grid-cols-[1.5rem_minmax(0,1.4fr)_minmax(0,1fr)_6.5rem_minmax(0,1.3fr)] @3xl:gap-x-4">
        <span
          className={cx("text-ui text-tk-ink-3 col-start-1 row-start-1 flex h-5 items-center", NUM)}
        >
          {editable && done ? (
            <span className="inline-flex" aria-label={`Line ${no}, decided`}>
              <Tick ring earned={earned} />
            </span>
          ) : (
            no
          )}
        </span>
        <span className="col-start-2 row-start-1 flex min-w-0 flex-col gap-1">
          <b className="text-ui text-tk-ink font-semibold">{medName(m)}</b>
          <span className="flex flex-wrap gap-1">
            <Label>{mm.ven}</Label>
            {mm.controlled ? <Label>Controlled</Label> : null}
            {(i?.flags ?? [])
              .filter((f) => f !== "sterile" && f !== "cd")
              .map((f) => (
                <Label key={f}>{FLAG_WORD[f]}</Label>
              ))}
          </span>
          <span className={cx("text-cap text-tk-ink-3", NUM)}>
            {here ? `${units(here, m)} here` : "None here"} ·{" "}
            {store ? `${units(store, m)} in the store` : "none in the store"}
          </span>
        </span>
        <span className="text-ui text-tk-ink-2 col-start-2 @3xl:col-start-3 @3xl:row-start-1">
          {mm.form.charAt(0).toUpperCase() + mm.form.slice(1)} · {i?.route ?? "Supply"}
        </span>
        <span
          className={cx(
            "text-ui text-tk-ink col-start-2 @3xl:col-start-4 @3xl:row-start-1 @3xl:text-right",
            NUM,
          )}
        >
          {units(q, m)}
          {mm.controlled ? (
            <span className="text-cap text-tk-ink-2 block">({words(q)})</span>
          ) : null}
        </span>
        <p className="text-ui text-tk-ink-2 border-tk-line bg-tk-sunk col-start-2 m-0 flex w-fit max-w-full flex-wrap items-baseline gap-x-1.5 justify-self-start rounded-full border px-3 py-1 @3xl:col-span-3 @3xl:col-start-2 @3xl:row-start-2">
          <span className="sr-only">Directions: </span>
          <b className="text-tk-ink font-semibold">
            {rg?.route ?? SIG_ROUTE[i?.route ?? ""] ?? "Supply"}
          </b>
          <span className="text-tk-ink">{medName(m)}</span>
          {rg ? (
            <>
              <span className="text-cap text-tk-ink-3">{rg.strength}</span>
              <b className={cx("text-tk-ink font-semibold", NUM)}>{rg.dose}</b>
              <b className="text-tk-ink font-semibold">{rg.often}</b>
              <span aria-label="for">×</span>
              <b className={cx("text-tk-ink font-semibold", NUM)}>{rg.long}</b>
            </>
          ) : i?.route ? (
            <>
              <Slot>Dose</Slot>
              <Slot>How often</Slot>
              <span aria-hidden>×</span>
              <Slot>How long</Slot>
            </>
          ) : (
            <span className={NUM}>{units(q, m)}</span>
          )}
        </p>
        <span className="col-start-2 @3xl:col-start-5 @3xl:row-span-2 @3xl:row-start-1">
          {editable ? (
            <SupplyChoice
              name={medName(m)}
              value={k.decision}
              giveOff={here ? undefined : "None at the Dispensary: owe it"}
              onChange={(d) => onChange({ decision: d })}
            />
          ) : (
            <Tag state={k.decision === "give" ? "live" : k.decision ? "doing" : "todo"}>
              {decisionWord}
            </Tag>
          )}
        </span>
      </div>

      <div
        inert={!open}
        className={cx(
          "ease-tk grid transition-[grid-template-rows,opacity] duration-250 motion-reduce:transition-none",
          open ? "grid-rows-[1fr] opacity-100" : "-mt-2.5 grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          {open ? (
            <div className="bg-tk-sunk rounded-ctl flex flex-col gap-3 px-3 py-2.5 @3xl:ml-[2.25rem]">
              {k.decision === "hold" ? (
                <div className="flex flex-col gap-1.5">
                  <Sub>Why it is held</Sub>
                  <div role="group" aria-label="Why it is held" className="flex flex-wrap gap-1">
                    {HOLD_WHY.map((h) => (
                      <Pick key={h} selected={k.hold === h} onClick={() => onChange({ hold: h })}>
                        {h}
                      </Pick>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <Sub>Batch, earliest expiry first</Sub>
                    <div
                      role="group"
                      aria-label={`Batch for ${medName(m)}`}
                      className="flex flex-wrap gap-1"
                    >
                      {shownBatches.map((b) => (
                        <Pick
                          key={b.id}
                          selected={b.id === k.batch}
                          onClick={() => onChange({ batch: b.id, others: false })}
                        >
                          <span className="font-mono">{b.batch}</span> · expires {b.expires} ·{" "}
                          {units(b.units, m)}
                        </Pick>
                      ))}
                      {!k.others && batches.length > 1 ? (
                        <Button size="s" tone="ghost" onClick={() => onChange({ others: true })}>
                          Other batch
                        </Button>
                      ) : null}
                    </div>
                    <span className="text-cap text-tk-ink-3">Scan the box to confirm it.</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Sub>Giving</Sub>
                    <span className="flex items-center gap-1">
                      <Button
                        size="s"
                        aria-label={`Less ${medName(m)}`}
                        onClick={() => onChange({ qty: String(Math.max(0, n - 1) || "") })}
                      >
                        −
                      </Button>
                      <Shake n={problem?.startsWith("Only") ? n : 0}>
                        <input
                          className={cx(
                            "border-tk-line-strong bg-tk-surface text-ui text-tk-ink rounded-ctl h-8 w-16 border px-2 text-right",
                            NUM,
                            FOCUS,
                          )}
                          inputMode="numeric"
                          aria-label={`Quantity of ${medName(m)}, in ${unitOf(m)}s`}
                          value={k.qty}
                          onChange={(e) => onChange({ qty: digits(e.target.value) })}
                        />
                      </Shake>
                      <Button
                        size="s"
                        aria-label={`More ${medName(m)}`}
                        onClick={() => onChange({ qty: String(n + 1) })}
                      >
                        +
                      </Button>
                      <span className={cx("text-cap text-tk-ink-2", NUM)}>
                        {unitOf(m)}s of {q}
                      </span>
                    </span>
                    <span className="text-cap text-tk-ink-3">
                      Typed or stepped, never filled in.
                    </span>
                  </div>
                </div>
              )}
              {k.decision === "give" && n && n !== q ? (
                <div className="flex flex-col gap-1.5">
                  <Sub>Why the quantity differs</Sub>
                  <div
                    role="group"
                    aria-label="Why the quantity differs"
                    className="flex flex-wrap gap-1"
                  >
                    {(n < q ? LESS_WHY : MORE_WHY).map((w) => (
                      <Pick key={w} selected={k.why === w} onClick={() => onChange({ why: w })}>
                        {w}
                      </Pick>
                    ))}
                  </div>
                </div>
              ) : null}
              {problem ? (
                <span className="text-cap text-tk-ink inline-flex items-center gap-1" role="status">
                  <CircleAlertIcon {...ICON} className="size-3.5 shrink-0" />{" "}
                  <SwapText>{problem}</SwapText>
                </span>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}

/**
 * Talking to the prescriber about one check: a message to their Tether queue, or a call now with what they said.
 * The message is written for you from the check and stays editable; the check, the line and the patient's
 * allergies travel with it. A confirmed call answers the check; anything else holds the line until they answer.
 */
function QueryDialog({
  rx,
  c,
  onSend,
  onClose,
}: {
  rx: Rx;
  c: Check;
  onSend: (q: Query) => void;
  onClose: () => void;
}) {
  const p = PTS[rx.pt]!;
  const f = RECORD[rx.pt];
  const by = prescriberOf(rx);
  const line = c.line ? rx.lines.find((l) => l.id === c.line) : undefined;
  const [how, setHow] = useState<"queue" | "phone">("queue");
  const [ask, setAsk] = useState<string | null>(null);
  const [edited, setEdited] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<Query["waiting"]>("waits");
  const written = `${ask ?? "Please advise"}: ${line ? `${medName(line.med)}, ` : ""}${c.title.toLowerCase()}. ${p.name} (${p.no}), ${rx.id}.`;
  const text = edited ?? written;
  const rg = line ? REGIMEN[line.med] : undefined;
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      title={`Talk to the prescriber: ${p.name}`}
      description={`${line ? `${medName(line.med)} · ` : ""}${c.title}`}
      submit={how === "queue" ? `Send to ${by.name}` : "Record the call"}
      missing={
        !ask
          ? "Choose what you are asking"
          : how === "phone" && !outcome
            ? "Say what the prescriber said"
            : !text.trim()
              ? "Write the message"
              : undefined
      }
      onSubmit={() =>
        onSend({
          ask: ask!,
          how,
          text: text.trim(),
          outcome: how === "phone" ? ((outcome ?? undefined) as Query["outcome"]) : undefined,
          waiting,
          at: NOW.time,
        })
      }
    >
      <div className="grid gap-4 @3xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-3">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Person name={by.name} more={`${by.cadre} · ${rx.from}`} />
            <span className="text-cap text-tk-ink-3 ml-auto">Phone {by.ext}</span>
          </span>
          <Segments
            label="How"
            value={how}
            onChange={(v) => {
              setHow(v);
              setOutcome(null);
            }}
            options={[
              { value: "queue", label: "Message to their queue" },
              { value: "phone", label: "Phone now" },
            ]}
          />
          <Sub>What you are asking</Sub>
          <RadioGroup
            label="What you are asking"
            value={ask}
            onChange={setAsk}
            options={ASKS.map((a) => ({ value: a, label: a }))}
          />
          <TextField
            label={how === "queue" ? "Message" : "Note of the call"}
            hint={edited == null ? "Written from the check; change it as you need." : undefined}
            rows={3}
            value={text}
            onChange={setEdited}
          />
          {how === "phone" ? (
            <>
              <Sub>What the prescriber said</Sub>
              <RadioGroup
                label="What the prescriber said"
                value={outcome}
                onChange={setOutcome}
                options={[
                  { value: "confirmed", label: "Confirmed: give it as written" },
                  { value: "will_change", label: "Will change the prescription" },
                  { value: "no_answer", label: "No answer" },
                ]}
              />
            </>
          ) : null}
          {how === "queue" || outcome !== "confirmed" ? (
            <>
              <Sub>Meanwhile, the patient</Sub>
              <RadioGroup
                label="Meanwhile, the patient"
                value={waiting}
                onChange={(v) => setWaiting(v as Query["waiting"])}
                options={[
                  { value: "waits", label: "Waits at the Dispensary" },
                  { value: "comes_back", label: "Comes back later" },
                ]}
              />
            </>
          ) : null}
        </div>
        <section
          aria-label="Sent with it"
          className="border-tk-line rounded-ctl bg-tk-sunk flex flex-col gap-2 self-start border px-3 py-2.5"
        >
          <span className="text-cap text-tk-ink-2 font-semibold">Sent with it</span>
          <dl className="m-0 flex flex-col gap-2">
            <DocField label="The check">
              {LEVEL_WORD[c.level]}: {c.title}
            </DocField>
            {line ? (
              <DocField label="The line">
                {medName(line.med)}
                {rg ? ` · ${rg.dose} ${rg.often} × ${rg.long}` : ""} ·{" "}
                {units(asked(line.med), line.med)}
              </DocField>
            ) : null}
            <DocField label="Patient">
              <Person name={p.name} more={`${p.no} · ${p.who}`} />
            </DocField>
            <DocField label="Allergies">{f?.allergy ?? "None recorded"}</DocField>
            <DocField label="Prescription">
              <Code>{rx.id}</Code> · written {writtenAt(rx.waited)}
            </DocField>
          </dl>
          <span className="text-cap text-tk-ink-3">
            {how === "queue"
              ? "Their answer comes back to this check."
              : outcome === "confirmed"
                ? "The check is answered as confirmed by phone, with the prescriber's name."
                : "The line is held until they answer."}
          </span>
        </section>
      </div>
    </FormDialog>
  );
}

/* ─── Owed ───────────────────────────────────────────────────────────────────────────────────────────── */

type OwedFilter = "all" | "shelf" | "patient" | "out" | "held";

function OwedTable({ rows }: { rows: Owed[] }) {
  const { s, mut } = usePharm();
  const [q, setQ] = useState("");
  const [f, setF] = useState<OwedFilter>("all");
  const [hand, setHand] = useState<Owed | null>(null);
  const [close, setClose] = useState<{ o: Owed; bought: boolean } | null>(null);
  const state = (o: Owed): Exclude<OwedFilter, "all"> =>
    o.held
      ? "held"
      : o.group === "patient"
        ? "patient"
        : have(s, o.med, HERE) > 0
          ? "shelf"
          : "out";
  const counts = (k: OwedFilter) =>
    k === "all" ? rows.length : rows.filter((o) => state(o) === k).length;
  const shown = rows.filter(
    (o) =>
      (f === "all" || state(o) === f) &&
      `${PTS[o.pt]!.name} ${medName(o.med)}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const WORD: Record<OwedFilter, string> = {
    all: "All",
    shelf: "On the shelf here",
    patient: "Buying outside",
    out: "Still out",
    held: "Held",
  };
  return (
    <Panel title="Owed and held" count={rows.length}>
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3">
        <SearchBox
          label="Search owed lines"
          placeholder="Search patient or medicine"
          value={q}
          onChange={setQ}
          className="flex-1 basis-48"
        />
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1">
          {(["all", "shelf", "patient", "out", "held"] as const).map((k) => (
            <Pick key={k} selected={f === k} onClick={() => setF(k)}>
              {WORD[k]} <span className={NUM}>{counts(k)}</span>
            </Pick>
          ))}
        </div>
      </div>
      {shown.length ? (
        <div className="relative overflow-x-auto pt-2">
          <table className="w-full min-w-[60rem] border-collapse">
            <caption className="sr-only">Owed and held lines</caption>
            <thead>
              <tr className="border-tk-line text-cap text-tk-ink-3 border-b text-left">
                <th className="px-4 py-2 font-medium">Patient</th>
                <th className="px-4 py-2 font-medium">Medicine</th>
                <th className="px-4 py-2 text-right font-medium">Owed</th>
                <th className="px-4 py-2 font-medium">Since</th>
                <th className="px-4 py-2 font-medium">Stock now</th>
                <th className="px-4 py-2 font-medium">Told</th>
                <th className="px-4 py-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((o) => {
                const st = state(o);
                return (
                  <tr
                    key={o.id}
                    className="border-tk-line text-ui border-b align-middle last:border-b-0 [&>td]:px-4 [&>td]:py-2"
                  >
                    <td>
                      <Patient id={o.pt} />
                    </td>
                    <td className="">
                      <MedName id={o.med} />
                    </td>
                    <td className={cx("text-tk-ink-2 text-right whitespace-nowrap", NUM)}>
                      {o.qty ? (
                        units(o.qty, o.med)
                      ) : (
                        <span className="text-tk-ink-3">Not recorded</span>
                      )}
                    </td>
                    <td className="text-tk-ink-2 whitespace-nowrap">{o.since}</td>
                    <td className="">
                      {st === "held" ? (
                        <Flag tone="caution">{`Held: ${o.held}`}</Flag>
                      ) : st === "shelf" ? (
                        <Flag tone="ok">On the shelf here</Flag>
                      ) : st === "patient" ? (
                        <Flag tone={null}>Buying outside</Flag>
                      ) : have(s, o.med, "store") ? (
                        <Flag tone="caution">Main store only</Flag>
                      ) : (
                        <Flag tone="critical">Still out</Flag>
                      )}
                    </td>
                    <td className="">
                      <span
                        role="group"
                        aria-label={`Told ${PTS[o.pt]!.name}`}
                        className="flex gap-1 [&>button]:whitespace-nowrap"
                      >
                        {(["Phoned", "Not reachable"] as const).map((t) => (
                          <Pick
                            key={t}
                            selected={o.told === t}
                            onClick={() =>
                              mut((d) => {
                                const x = d.owed.find((y) => y.id === o.id)!;
                                x.told = x.told === t ? undefined : t;
                              })
                            }
                          >
                            {t}
                          </Pick>
                        ))}
                      </span>
                    </td>
                    <td className="text-right whitespace-nowrap">
                      {st === "shelf" ? (
                        <Button
                          size="s"
                          tone="primary"
                          disabledReason={
                            med(o.med).controlled
                              ? "Controlled: supply from the prescription"
                              : undefined
                          }
                          onClick={() => setHand(o)}
                        >
                          Hand over
                        </Button>
                      ) : null}
                      {st === "patient" ? (
                        <Button size="s" onClick={() => setClose({ o, bought: true })}>
                          Record what they bought
                        </Button>
                      ) : null}{" "}
                      <Button size="s" tone="ghost" onClick={() => setClose({ o, bought: false })}>
                        Close the line
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-3">
          <EmptyState
            title={rows.length ? "Nothing matches" : "Nobody is owed medicine"}
            body={
              rows.length
                ? "Try another search or filter."
                : "When a medicine is out at the hand-over, choose Owe it and the patient appears here."
            }
          />
        </div>
      )}
      {hand ? <OwedHandDialog o={hand} onClose={() => setHand(null)} /> : null}
      {close ? (
        <CloseLineDialog
          key={close.o.id}
          o={close.o}
          bought={close.bought}
          onClose={() => setClose(null)}
        />
      ) : null}
    </Panel>
  );
}

function OwedHandDialog({ o, onClose }: { o: Owed; onClose: () => void }) {
  const { s, mut, say, me } = usePharm();
  const batches = live(s, o.med, HERE).filter((b) => b.units > 0);
  const [batch, setBatch] = useState(batches[0]?.id ?? null);
  const [qty, setQty] = useState(o.qty ? String(o.qty) : "");
  const [checked, setChecked] = useState(false);
  const b = batches.find((x) => x.id === batch);
  const n = Number(digits(qty));
  return (
    <FormDialog
      open
      onClose={onClose}
      title={`Hand over owed medicine: ${PTS[o.pt]!.name}`}
      description={`${medName(o.med)} · owed ${o.qty ? units(o.qty, o.med) : ""} since ${o.since}`}
      submit="Hand over"
      missing={
        !b
          ? "Choose a batch"
          : !n
            ? "Type the quantity you are giving"
            : n > b.units
              ? `Only ${units(b.units, o.med)} in batch ${b.batch}`
              : !checked
                ? "Check the patient's identity first"
                : undefined
      }
      onSubmit={() => {
        mut((d) => {
          d.batches.find((x) => x.id === batch)!.units -= n;
          d.owed.find((x) => x.id === o.id)!.closed = `Supplied ${NOW.time} by ${me}`;
        });
        say(`Owed ${medName(o.med)} handed over to ${PTS[o.pt]!.name}`);
        onClose();
      }}
    >
      <Sub>Batch, earliest expiry first</Sub>
      <div role="group" aria-label="Batch" className="flex flex-wrap gap-1">
        {batches.map((x) => (
          <Pick key={x.id} selected={x.id === batch} onClick={() => setBatch(x.id)}>
            <span className="font-mono">{x.batch}</span> · expires {x.expires} ·{" "}
            {units(x.units, o.med)}
          </Pick>
        ))}
      </div>
      <TextField
        label={`Giving (${unitOf(o.med)}s)`}
        value={qty}
        onChange={(v) => setQty(digits(v))}
      />
      <Quiet>
        The owed quantity was decided at the first visit. Change it only if the prescriber did.
      </Quiet>
      <Checkbox
        label="Identity checked at the window"
        checked={checked}
        onChange={(e) => setChecked(e.target.checked)}
      />
    </FormDialog>
  );
}

const CLOSE_REASONS = [
  "Not collected",
  "The patient declined",
  "Filled elsewhere",
  "Other (with text)",
];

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

/* ─── Handed over ────────────────────────────────────────────────────────────────────────────────────── */

function DoneTable({ rows }: { rows: Rx[] }) {
  const { say } = usePharm();
  const [q, setQ] = useState("");
  const shown = [...rows]
    .sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""))
    .filter((r) => PTS[r.pt]!.name.toLowerCase().includes(q.trim().toLowerCase()));
  const givenWords = (r: Rx) =>
    r.given?.length
      ? r.given.map((g) => `${units(g.qty, g.med)} ${medName(g.med)}`).join(" · ")
      : r.lines
          .filter((l) => l.decision === "give")
          .map((l) => medName(l.med))
          .join(" · ") || "None given";
  return (
    <Panel title="Handed over today" count={rows.length}>
      <div className="flex px-4 pt-3">
        <SearchBox
          label="Search handed over"
          placeholder="Search patient"
          value={q}
          onChange={setQ}
          className="flex-1 basis-48 @3xl:max-w-80"
        />
      </div>
      {shown.length ? (
        <div className="relative overflow-x-auto pt-2">
          <table className="w-full min-w-[44rem] border-collapse">
            <caption className="sr-only">Handed over today</caption>
            <thead>
              <tr className="border-tk-line text-cap text-tk-ink-3 border-b text-left">
                <th className="px-4 py-2 font-medium">When</th>
                <th className="px-4 py-2 font-medium">Patient</th>
                <th className="px-4 py-2 font-medium">Given</th>
                <th className="px-4 py-2 font-medium">By</th>
                <th className="px-4 py-2 font-medium">Witness</th>
                <th className="px-4 py-2 text-right font-medium">Labels</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr
                  key={r.id}
                  className="border-tk-line text-ui border-b align-middle last:border-b-0 [&>td]:px-4 [&>td]:py-2"
                >
                  <td className={cx("text-tk-ink-2", NUM)}>{r.doneAt ?? "Not recorded"}</td>
                  <td className="">
                    <Patient id={r.pt} more={`${r.id} · ${r.from}`} />
                  </td>
                  <td className={cx("text-tk-ink-2", NUM)}>{givenWords(r)}</td>
                  <td>{r.by ? <Person name={r.by} /> : "Not recorded"}</td>
                  <td>
                    {r.witness ? (
                      <Person
                        name={r.witness.replace(" (paper)", "")}
                        more={r.witness.endsWith("(paper)") ? "On paper" : undefined}
                      />
                    ) : (
                      <span className="text-tk-ink-3">Not needed</span>
                    )}
                  </td>
                  <td className="text-right">
                    <Button
                      size="s"
                      tone="ghost"
                      icon={<PrinterIcon {...ICON} className="size-3.5" />}
                      onClick={() => say(`Labels for ${r.id}: nothing prints in this preview`)}
                    >
                      Reprint
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-3">
          <EmptyState
            title={rows.length ? "Nothing matches" : "Nothing has been handed over today"}
          />
        </div>
      )}
    </Panel>
  );
}
