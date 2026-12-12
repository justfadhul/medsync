/**
 * The pharmacy desk preview, drawn in the ward doctor desk's frame. It mirrors the real workspace's places
 * (`lib/pharmacy/ia.ts`): Today, Dispense, Patients (Inpatients, Outpatients, Immunisation, Reminders), Stock
 * (Medicines and supplies, Store), Controls (Controlled drugs, Shift handover, Investigations), Records, Team and
 * Set-up. Everything is sample data held in page state: no dose, strength, range or limit is shown anywhere.
 */
import type { DeskPageDef } from "./desk-frame";
import type { Page, PharmState, Role, Stage } from "./pharmacy-data";
import type { StoreAsk } from "./pharmacy-store";
import type { Hue } from "@/components/tether-kit";
import { useMemo, useState } from "react";
import {
  ArrowLeftRightIcon,
  BedDoubleIcon,
  ChevronRightIcon,
  ClockIcon,
  FileTextIcon,
  HouseIcon,
  LockIcon,
  MessageSquareIcon,
  PackageIcon,
  PillIcon,
  SearchCheckIcon,
  SettingsIcon,
  SyringeIcon,
  UserIcon,
  UsersIcon,
  WarehouseIcon,
  WifiOffIcon,
} from "lucide-react";

import {
  Avatar,
  Banner,
  Button,
  cx,
  FOCUS,
  HUE_DOT,
  ICON,
  NUM,
  PLACE,
  RadioGroup,
  RollNumber,
  SwitchRow,
  Tag,
  useToasts,
} from "@/components/tether-kit";
import { DeskFrame, FormDialog, Line, Lines } from "./desk-frame";
import { CasesPage } from "./pharmacy-cases";
import { CdPage } from "./pharmacy-cd";
import { HandoverPage } from "./pharmacy-controls";
import {
  HOSPITAL,
  medName,
  MEDS,
  NOW,
  placeName,
  ROLE_NAME,
  ROLE_WORD,
  STAFF,
  STAGE_WORD,
} from "./pharmacy-data";
import { PharmContext, usePharm } from "./pharmacy-desk";
import { DispensePage, waitingRx } from "./pharmacy-dispense";
import { ImmunisationPage } from "./pharmacy-immunisation";
import { INFO, ugx } from "./pharmacy-med-info";
import { MedicinesPage } from "./pharmacy-medicines";
import { RemindersPage } from "./pharmacy-patients";
import { recallLeft } from "./pharmacy-recall";
import { RecordsPage, TeamPage } from "./pharmacy-records";
import { seed } from "./pharmacy-seed";
import { SetupPage } from "./pharmacy-setup";
import { RecallDialog } from "./pharmacy-stock";
import { StorePage } from "./pharmacy-store";
import { have, valueAt } from "./pharmacy-store-logic";
import { InpatientsPage, OutpatientsPage } from "./pharmacy-wardpts";

const PAGES: Record<Page, DeskPageDef> = {
  today: {
    title: "Today",
    context: "Your work for this shift, the most pressing first.",
    hue: "violet",
    icon: HouseIcon,
  },
  dispense: {
    title: "Dispense",
    context: "Prescriptions waiting, ready to collect, owed and handed over.",
    hue: "violet",
    icon: PillIcon,
  },
  inpatients: {
    title: "Inpatients",
    hue: "sky",
    icon: BedDoubleIcon,
  },
  outpatients: {
    title: "Outpatients",
    hue: "sky",
    icon: UserIcon,
  },
  immunisation: {
    title: "Immunisation",
    context: "Vaccine stock, the fridge, today's clinic, the register and defaulters.",
    hue: "sky",
    icon: SyringeIcon,
  },
  reminders: {
    title: "Reminders",
    context: "Messages going to patients today, and the rules that send them.",
    hue: "sky",
    icon: MessageSquareIcon,
  },
  medicines: {
    title: "Medicines and supplies",
    context: "Every item, where it is, its batches and their expiry.",
    hue: "plum",
    icon: PackageIcon,
  },
  store: {
    title: "Main store",
    context: "The main store: requisitions, deliveries, counts and orders.",
    hue: "plum",
    icon: WarehouseIcon,
  },
  cd: {
    title: "Controlled drugs",
    context: "The registers, entries to fix, balance checks and paper witnesses.",
    hue: "cyan",
    icon: LockIcon,
  },
  handover: {
    title: "Shift handover",
    context: "Count, keys and open items, signed by both shifts.",
    hue: "cyan",
    icon: ArrowLeftRightIcon,
  },
  cases: {
    title: "Investigations",
    context: "A case for every count that does not match, with an owner and a sign-off.",
    hue: "cyan",
    icon: SearchCheckIcon,
  },
  records: {
    title: "Records",
    context: "The audit trail, losses, paper sheets and reports.",
    hue: "slate",
    icon: FileTextIcon,
  },
  team: {
    title: "Team",
    context: "Who is on duty, where, who can witness, and the week's workload.",
    hue: "slate",
    icon: UsersIcon,
  },
  setup: {
    title: "Set-up",
    context: "Going live, places, items, rules, people and messages. The in-charge's.",
    hue: "slate",
    icon: SettingsIcon,
  },
};

const GROUPS = [
  { hue: "violet", ids: ["today", "dispense"] },
  {
    title: "Patients",
    hue: "sky",
    ids: ["inpatients", "outpatients", "immunisation", "reminders"],
  },
  { title: "Stock", hue: "plum", ids: ["medicines", "store"] },
  { title: "Controls", hue: "cyan", ids: ["cd", "handover", "cases"] },
  { title: "Records", hue: "slate", ids: ["records", "team", "setup"] },
] as const;

/** The eight jobs the real shell's "Start" offers, each sent to the page that does it. */
const JOBS: { id: string; label: string; note: string; to: [Page, string?] }[] = [
  {
    id: "rx",
    label: "Dispense a prescription",
    note: "Dispense, Waiting",
    to: ["dispense", "waiting"],
  },
  {
    id: "pick",
    label: "Pick for a ward round",
    note: "Inpatients, Round pick list",
    to: ["inpatients", "round"],
  },
  { id: "issue", label: "Issue a requisition", note: "Store, Main store", to: ["store", "main"] },
  {
    id: "receive",
    label: "Receive a delivery",
    note: "Store, Receive a delivery",
    to: ["store", "receive"],
  },
  {
    id: "vaccinate",
    label: "Record a vaccination",
    note: "Immunisation, Clinic",
    to: ["immunisation", "clinic"],
  },
  {
    id: "check",
    label: "Do a balance check",
    note: "Controlled drugs, Balance checks",
    to: ["cd", "checks"],
  },
  { id: "handover", label: "Hand over the shift", note: "Shift handover", to: ["handover"] },
  { id: "report", label: "Report a discrepancy", note: "Investigations", to: ["cases"] },
  {
    id: "recall",
    label: "Recall a batch",
    note: "Block it, take it off the shelves, tell the patients",
    to: ["medicines", "list"],
  },
];

interface Work {
  key: string;
  group: string;
  title: string;
  sub: string;
  late?: boolean;
  roles: Role[];
  to: [Page, string?];
}

function work(s: PharmState): Work[] {
  const out: Work[] = [];
  const add = (w: Work | false) => w && out.push(w);
  const waiting = waitingRx(s.rx);
  const first = waiting.filter((r) => r.lane === "first");
  const ready = s.rx.filter((r) => r.stage === "ready");
  const picks = s.wardNeeds.filter((n) => n.kind === "pick");
  const overdue = s.refills.filter((r) => r.status === "overdue" || r.status === "today");
  const courses = s.courses.filter((c) => c.due);
  const flags = s.flags.filter((f) => !f.closed);
  const reqs = s.reqs.filter((r) => r.state === "raised");
  const counting = s.deliveries.filter((d) => d.state === "counting");
  const low = s.vaccines.filter((v) => v.atEpi < v.min);
  const excursions = s.fridges.filter((f) => f.excursion && !f.excursion.acted);
  const P: Role[] = ["pharmacist"];
  const S: Role[] = ["storekeeper"];
  const I: Role[] = ["incharge"];
  add(
    first.length > 0 && {
      key: "first",
      group: "Dispense",
      title: `${first.length} to review first`,
      sub: `Longest wait ${Math.max(...first.map((r) => r.waited))} min`,
      late: first.some((r) => r.waited > 30),
      roles: P,
      to: ["dispense", "waiting"],
    },
  );
  add(
    waiting.length > first.length && {
      key: "wait",
      group: "Dispense",
      title: `${waiting.length - first.length} more prescriptions waiting`,
      sub: "Standard review",
      roles: P,
      to: ["dispense", "waiting"],
    },
  );
  add(
    ready.length > 0 && {
      key: "ready",
      group: "Dispense",
      title: `${ready.length} ready to collect`,
      sub: "Hand over at the window",
      roles: P,
      to: ["dispense", "ready"],
    },
  );
  add(
    picks.length > 0 && {
      key: "picks",
      group: "Inpatients",
      title: `${picks.length} ward medicines to pick`,
      sub: [...new Set(picks.map((n) => placeName(n.ward)))].join(" · "),
      roles: P,
      to: ["inpatients", "mar"],
    },
  );
  add(
    overdue.length > 0 && {
      key: "refills",
      group: "Outpatients",
      title: `${overdue.length} refills due or missed`,
      sub: "Call, or hand over when the patient comes",
      late: s.refills.some((r) => r.status === "overdue"),
      roles: P,
      to: ["outpatients", "refills"],
    },
  );
  add(
    courses.length > 0 && {
      key: "courses",
      group: "Outpatients",
      title: `${courses.length} antibiotic course check-in due`,
      sub: "Ask how the course is going",
      roles: P,
      to: ["outpatients", "courses"],
    },
  );
  for (const f of flags)
    add({
      key: f.id,
      group: "Controlled drugs",
      title: f.title,
      sub: f.meta,
      late: f.kind === "disc",
      roles: f.kind === "paper" ? I : f.kind === "due" ? S : f.kind === "disc" ? [...P, ...I] : P,
      to: ["cd", f.kind === "paper" ? "paper" : "flags"],
    });
  for (const r of reqs)
    add({
      key: r.id,
      group: "Store",
      title: `${r.urgent ? "Urgent requisition" : "Requisition"} from ${placeName(r.from)}`,
      sub: `${r.id} · raised ${r.raised} · ${r.lines.length} lines`,
      late: r.urgent,
      roles: S,
      to: ["store", "main"],
    });
  for (const d of counting)
    add({
      key: d.id,
      group: "Store",
      title: `Delivery to count: ${d.supplier}`,
      sub: `${d.note} · arrived ${d.arrived}`,
      roles: S,
      to: ["store", "receive"],
    });
  add(
    low.length > 0 && {
      key: "vax",
      group: "Immunisation",
      title: `${low.length} vaccine below its minimum at the clinic`,
      sub: low.map((v) => v.name).join(" · "),
      roles: S,
      to: ["immunisation", "stock"],
    },
  );
  for (const f of excursions)
    add({
      key: f.id,
      group: "Immunisation",
      title: `${f.name}: out of range, not acted on`,
      sub: `Logged ${f.excursion!.at} · ${f.place}`,
      late: true,
      roles: [...S, ...I],
      to: ["immunisation", "cold"],
    });
  for (const c of s.cases.filter((x) => x.status === "new" || x.status === "signoff"))
    add({
      key: c.id,
      group: "Investigations",
      title: c.status === "new" ? `Not assigned: ${c.title}` : `To sign off: ${c.title}`,
      sub: `${c.id} · ${c.due}`,
      late: c.overdue,
      roles: I,
      to: ["cases"],
    });
  for (const h of s.handovers.filter((x) => x.result === "missed" && !x.explained))
    add({
      key: h.id,
      group: "Shift handover",
      title: `No handover recorded: ${placeName(h.place)}`,
      sub: h.at,
      late: true,
      roles: I,
      to: ["handover"],
    });
  for (const c of s.counts.filter((x) => x.state !== "done"))
    add({
      key: c.id,
      group: "Store",
      title:
        c.state === "approval" ? `Count to approve: ${c.label}` : `Count in progress: ${c.label}`,
      sub: `${c.id} · ${c.lines.length} lines`,
      roles: c.state === "approval" ? I : S,
      to: ["store", "main"],
    });
  for (const r of (s.recalls ?? []).filter((x) => x.status === "open"))
    add({
      key: r.id,
      group: "Store",
      title: `Recall open: ${medName(r.med)}, batch ${r.batch}`,
      sub: recallLeft(s, r),
      late: true,
      roles: [...S, ...I],
      to: ["medicines", `recall:${r.id}`],
    });
  for (const r of s.reports.filter((x) => x.state !== "submitted"))
    add({
      key: r.id,
      group: "Records",
      title: `${r.title}: ${r.state === "draft" ? "to check" : "to submit"}`,
      sub: `${r.month} · ${r.due}`,
      late: true,
      roles: I,
      to: ["records", "reports"],
    });
  add(
    !s.handoverSent && {
      key: "ho",
      group: "Shift handover",
      title: "Hand over at 17:00",
      sub: `${placeName(s.station)} · count, keys and open items`,
      roles: [...P, ...S],
      to: ["handover"],
    },
  );
  return out.sort((a, b) => Number(!!b.late) - Number(!!a.late));
}

/* Stages in order, each with a chart hue: identity only, never a judgement (red, amber and green stay out). */
const STAGES: readonly Stage[] = ["to_review", "queried", "awaiting_cosign", "ready", "done"];
const STAGE_HUE: Record<Stage, Hue> = {
  to_review: "violet",
  queried: "sky",
  awaiting_cosign: "plum",
  ready: "cyan",
  done: "slate",
};

/** The first name, for the greeting: "Joan Atim" → "Joan". */
const firstName = (name: string) => name.split(" ")[0];
export const greeting = (time: string) => {
  const h = Number(time.slice(0, 2));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

function TodayPage() {
  const { s, mut, say, go, role, me } = usePharm();
  const [others, setOthers] = useState(false);
  const all = useMemo(() => work(s), [s]);
  const mine = all.filter((w) => w.roles.includes(role));
  const rest = all.filter((w) => !w.roles.includes(role));
  const late = mine.filter((w) => w.late);
  const next = mine.filter((w) => !w.late);
  const asks = s.witnessAsks.filter((w) => !w.answer);
  const waiting = waitingRx(s.rx);
  const longest = waiting.reduce((m, r) => Math.max(m, r.waited), 0);
  const ready = s.rx.filter((r) => r.stage === "ready");
  const done = s.rx.filter((r) => r.stage === "done");
  const byStage = Object.fromEntries(
    STAGES.map((st) => [st, s.rx.filter((r) => r.stage === st).length]),
  ) as Record<Stage, number>;
  const recent = s.audit.filter((a) => a.today).slice(0, 4);
  const answer = (id: string, a: "approved" | "declined") => {
    mut((d) => {
      d.witnessAsks.find((w) => w.id === id)!.answer = a;
    });
    say(a === "approved" ? "Approved with your sign-in." : "Declined. They are told at once.");
  };

  /* A figure is a door: it opens the list it counts. */
  const figures = [
    {
      label: "Waiting to review",
      value: waiting.length,
      note: waiting.length ? `Longest ${longest} min` : "None waiting",
      icon: PillIcon,
      hue: PAGES.dispense.hue,
      to: ["dispense", "waiting"] as const,
    },
    {
      label: "Ready to collect",
      value: ready.length,
      note: "At the window",
      icon: PackageIcon,
      hue: PAGES.dispense.hue,
      to: ["dispense", "ready"] as const,
    },
    {
      label: "Handed over",
      value: done.length,
      note: "Since 08:00",
      icon: FileTextIcon,
      hue: PAGES.dispense.hue,
      to: ["dispense", "done"] as const,
    },
    {
      label: "Late",
      value: all.filter((w) => w.late).length,
      note: `${late.length} of them yours`,
      icon: ClockIcon,
      hue: "slate" as Hue,
      to: null,
    },
  ];

  /* One piece of work: the whole row opens where it leads. */
  const row = (w: Work, first: boolean, own: boolean) => {
    const Icon = PAGES[w.to[0]].icon;
    return (
      <li key={w.key}>
        <button
          type="button"
          onClick={() => go(...w.to)}
          aria-label={`Open: ${w.title}`}
          className={cx(
            "group hover:bg-tk-hover ease-tk flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-100 motion-reduce:transition-none",
            FOCUS,
          )}
        >
          <span
            className={cx(
              "rounded-ctl bg-tk-place-tint text-tk-place-text inline-flex size-8 shrink-0 items-center justify-center",
              PLACE[PAGES[w.to[0]].hue],
            )}
          >
            <Icon {...ICON} className="size-4" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-ui text-tk-ink flex flex-wrap items-center gap-x-2 gap-y-1 font-medium">
              {w.title}
              {first ? <Tag state="live">Next up</Tag> : null}
              {w.late ? <Tag state="doing">Late</Tag> : null}
              {own ? null : <Tag>{w.roles.map((r) => ROLE_WORD[r]).join(", ")}</Tag>}
            </span>
            <span className="text-cap text-tk-ink-3 truncate">{w.sub}</span>
          </span>
          <span className="border-tk-line text-cap text-tk-ink-2 rounded-mark hidden shrink-0 items-center gap-1 border px-1.5 py-0.5 @2xl:inline-flex">
            <span className={cx("inline-flex", PLACE[PAGES[w.to[0]].hue], "text-tk-place-text")}>
              <Icon {...ICON} className="size-3" />
            </span>
            {w.group}
          </span>
          <ChevronRightIcon
            {...ICON}
            className="text-tk-ink-4 group-hover:text-tk-ink-2 size-4 shrink-0"
          />
        </button>
      </li>
    );
  };
  const group = (title: string, items: Work[], firstIsNext: boolean, own = true) =>
    items.length ? (
      <div>
        <h3 className="text-cap text-tk-ink-3 bg-tk-sunk border-tk-line m-0 border-b px-4 py-1.5 font-medium">
          {title} <span className={cx("text-tk-ink-4", NUM)}>{items.length}</span>
        </h3>
        <ul className="divide-tk-line m-0 list-none divide-y p-0">
          {items.map((w, i) => row(w, firstIsNext && i === 0, own))}
        </ul>
      </div>
    ) : null;
  const card = "border-tk-line bg-tk-surface rounded-panel overflow-hidden border";

  return (
    <>
      <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-4">
        {figures.map((f) => {
          const body = (
            <>
              <span className="text-ui text-tk-ink-2 flex items-center justify-between gap-2">
                {f.label}
                <span
                  className={cx(
                    "rounded-ctl bg-tk-place-tint text-tk-place-text inline-flex size-6 items-center justify-center",
                    PLACE[f.hue],
                  )}
                >
                  <f.icon {...ICON} className="size-3.5" />
                </span>
              </span>
              <span className={cx("text-fig text-tk-ink font-semibold", NUM)}>
                <RollNumber value={f.value} />
              </span>
              <span className="text-cap text-tk-ink-3">{f.note}</span>
            </>
          );
          const box = "rounded-panel border-tk-line flex flex-col gap-1 border p-4 text-left";
          return f.to ? (
            <button
              key={f.label}
              type="button"
              onClick={() => f.to && go(f.to[0], f.to[1])}
              className={cx(
                box,
                "hover:bg-tk-hover ease-tk transition-colors duration-100 motion-reduce:transition-none",
                FOCUS,
              )}
            >
              {body}
            </button>
          ) : (
            <div key={f.label} className={box}>
              {body}
            </div>
          );
        })}
      </div>

      <section aria-labelledby="by-stage" className={cx(card, "flex flex-col gap-3 p-4")}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="by-stage" className="text-ui text-tk-ink m-0 font-semibold">
            Prescriptions today, by stage
          </h2>
          <span className={cx("text-cap text-tk-ink-3", NUM)}>{s.rx.length} in all</span>
        </div>
        {/* A stage bar: one segment per stage, its width the share of today's prescriptions. */}
        <div
          role="img"
          aria-label={STAGES.map((st) => `${STAGE_WORD[st]} ${byStage[st]}`).join(", ")}
          className="flex h-2 gap-0.5"
        >
          {STAGES.filter((st) => byStage[st] > 0).map((st) => (
            <span
              key={st}
              className={cx("rounded-mark h-full", HUE_DOT[STAGE_HUE[st]])}
              style={{ flexGrow: byStage[st] }}
            />
          ))}
        </div>
        <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0">
          {STAGES.map((st) => (
            <li key={st} className="text-cap text-tk-ink-2 flex items-center gap-1.5">
              <span aria-hidden className={cx("size-2 rounded-full", HUE_DOT[STAGE_HUE[st]])} />
              {STAGE_WORD[st]}
              <span className={cx("text-tk-ink", NUM)}>{byStage[st]}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <section aria-labelledby="your-work" className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 id="your-work" className="text-title text-tk-ink m-0 font-semibold">
              Your work
            </h2>
            <span className="text-cap text-tk-ink-3">
              {ROLE_WORD[role]} · late first, then in the order it arrived
            </span>
          </div>
          <div className={card}>
            {mine.length ? (
              <>
                {group("Late", late, true)}
                {group("Next", next, late.length === 0)}
              </>
            ) : (
              <p className="text-ui text-tk-ink-3 m-0 px-4 py-6">
                Nothing is waiting for you. New work appears here as it arrives.
              </p>
            )}
            <div className="border-tk-line flex flex-wrap items-center gap-2 border-t px-4 py-2.5">
              <span className="text-cap text-tk-ink-3 flex-1">
                {rest.length} {rest.length === 1 ? "item" : "items"} for other roles on shift, shown
                so nothing is invisible.
              </span>
              <Button
                size="s"
                tone="ghost"
                aria-expanded={others}
                onClick={() => setOthers((x) => !x)}
              >
                {others ? "Hide" : "Show"}
              </Button>
            </div>
            {others ? group("Other roles", rest, false, false) : null}
          </div>
        </section>

        <aside className="flex min-w-0 flex-col gap-6" aria-label="Asks and who is on shift">
          <section aria-labelledby="witness" className="flex flex-col gap-3">
            <h2 id="witness" className="text-title text-tk-ink m-0 font-semibold">
              Asked to witness{" "}
              <span className={cx("text-tk-ink-3 font-normal", NUM)}>{asks.length}</span>
            </h2>
            {asks.length ? (
              asks.map((w) => (
                <div key={w.id} className={cx(card, "flex flex-col gap-3 p-4")}>
                  <span className="flex items-start gap-3">
                    <Avatar name={w.from} size="s" />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="text-ui text-tk-ink font-medium">{w.summary}</span>
                      <span className="text-cap text-tk-ink-3">
                        Asked by {w.from} · read it against what is in front of you
                      </span>
                    </span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    <Button size="s" tone="primary" onClick={() => answer(w.id, "approved")}>
                      Approve as {me}
                    </Button>
                    <Button size="s" tone="ghost" onClick={() => answer(w.id, "declined")}>
                      Decline
                    </Button>
                  </span>
                </div>
              ))
            ) : (
              <p className="text-ui text-tk-ink-3 m-0">No one is waiting for you to witness.</p>
            )}
          </section>
          <section aria-labelledby="activity" className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="activity" className="text-title text-tk-ink m-0 font-semibold">
                Recent activity
              </h2>
              <Button size="s" tone="ghost" onClick={() => go("records", "audit")}>
                View all
              </Button>
            </div>
            <ol className={cx(card, "m-0 flex list-none flex-col gap-3 p-4")}>
              {recent.map((a) => (
                <li key={a.id} className="flex items-start gap-2.5">
                  <Avatar name={a.who} size="s" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink">{a.action}</span>
                    <span className="text-cap text-tk-ink-3 truncate">{a.details}</span>
                  </span>
                  <span className={cx("text-cap text-tk-ink-3 shrink-0", NUM)}>{a.at}</span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="on-shift" className="flex flex-col gap-3">
            <h2 id="on-shift" className="text-title text-tk-ink m-0 font-semibold">
              On shift <span className={cx("text-tk-ink-3 font-normal", NUM)}>{STAFF.length}</span>
            </h2>
            <ul className={cx(card, "divide-tk-line m-0 list-none divide-y p-0")}>
              {STAFF.map((p) => (
                <li key={p.name} className="flex items-center gap-3 px-4 py-2.5">
                  <Avatar name={p.name} size="s" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-ui text-tk-ink font-medium">
                      {p.name}
                      {p.name === me ? (
                        <span className="text-tk-ink-3 font-normal"> (you)</span>
                      ) : null}
                    </span>
                    <span className="text-cap text-tk-ink-3">{p.role}</span>
                  </span>
                  <span
                    className={cx("text-cap text-tk-ink-3 flex shrink-0 items-center gap-1.5", NUM)}
                  >
                    <span
                      aria-hidden
                      className={cx(
                        "size-1.5 rounded-full",
                        p.shift.startsWith("on call") ? "border-tk-ink-3 border" : "bg-tk-accent",
                      )}
                    />
                    {p.shift}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}

export function PharmacySite() {
  const [s, setS] = useState<PharmState>(() => seed());
  const [page, setPage] = useState<Page>("today");
  const [views, setViews] = useState<Partial<Record<Page, string>>>({});
  const [start, setStart] = useState(false);
  const [report, setReport] = useState(false);
  const [recall, setRecall] = useState(false);
  const [storeAsk, setStoreAsk] = useState<StoreAsk>(null);
  const toasts = useToasts();
  const role = s.role;
  const me = ROLE_NAME[role];
  const desk = {
    s,
    mut: (fn: (d: PharmState) => void) =>
      setS((prev) => {
        const d = structuredClone(prev);
        fn(d);
        return d;
      }),
    say: (text: string) => toasts.push(text),
    go: (p: Page, v?: string) => {
      if (v) setViews((x) => ({ ...x, [p]: v }));
      setPage(p);
      window.scrollTo(0, 0);
    },
    view: (p: Page, first: string) => views[p] ?? first,
    setView: (p: Page, v: string) => setViews((x) => ({ ...x, [p]: v })),
    role,
    me,
    inCharge: role === "incharge",
  };
  const all = work(s);
  const count = (p: Page) => all.filter((w) => w.to[0] === p && w.roles.includes(role)).length;
  const counts: Partial<Record<Page, number>> = {
    today:
      all.filter((w) => w.roles.includes(role)).length +
      s.witnessAsks.filter((w) => !w.answer).length,
    dispense: waitingRx(s.rx).length,
    inpatients: s.wardNeeds.filter((n) => n.kind === "pick").length,
    outpatients: s.refills.filter((r) => r.status === "overdue" || r.status === "today").length,
    immunisation: count("immunisation"),
    store: s.reqs.filter((r) => r.state === "raised").length,
    cd: s.flags.filter((f) => !f.closed).length,
    cases: s.cases.filter((c) => c.status !== "closed").length,
    records: s.sheets.filter((x) => !x.entered).length,
  };
  const runJob = (id: string) => {
    const j = JOBS.find((x) => x.id === id);
    if (!j) return;
    setStart(false);
    desk.go(...j.to);
    if (id === "report") setReport(true);
    if (id === "recall") setRecall(true);
  };
  const arrive = () => {
    desk.mut((d) => {
      d.sim += 1;
      d.rx.unshift({
        id: `RX-${2050 + d.sim}`,
        pt: ["p5", "p7", "p8", "p1"][d.sim % 4]!,
        from: "Medical outpatients",
        lane: d.sim % 2 ? "standard" : "first",
        stage: "to_review",
        waited: 0,
        payment: "Paid",
        why: d.sim % 2 ? [] : ["High-risk medicine"],
        lines: [
          { id: "l1", med: "a", shelf: "on" },
          { id: "l2", med: "e", shelf: "on" },
        ],
      });
    });
    desk.say("A prescription arrived at Dispense.");
  };
  const pageBody: Record<Page, React.ReactNode> = {
    today: <TodayPage />,
    dispense: <DispensePage />,
    inpatients: <InpatientsPage />,
    outpatients: <OutpatientsPage />,
    immunisation: <ImmunisationPage />,
    reminders: <RemindersPage />,
    medicines: <MedicinesPage />,
    store: <StorePage ask={storeAsk} onAsk={setStoreAsk} />,
    cd: <CdPage />,
    handover: <HandoverPage />,
    cases: <CasesPage report={report} onReported={() => setReport(false)} />,
    records: <RecordsPage />,
    team: <TeamPage />,
    setup: <SetupPage />,
  };
  return (
    <PharmContext.Provider value={desk}>
      <DeskFrame<Page>
        label="Pharmacy desk"
        mark="Rx"
        title="Pharmacy"
        sub={HOSPITAL}
        pages={PAGES}
        groups={GROUPS}
        counts={counts}
        page={page}
        onGo={(p) => desk.go(p, p === "medicines" ? "list" : undefined)}
        clock={`${NOW.day} · ${NOW.time} · ${placeName(s.station)}`}
        footer={{ name: me, role: ROLE_WORD[role], status: s.offline ? "Offline" : "On shift" }}
        find={{
          label: "Find or start",
          placeholder: "Find a page or start a job",
          empty: "Nothing matches. Try a page name or a job.",
        }}
        commands={[
          ...JOBS.map((j) => ({ id: `job:${j.id}`, label: j.label, group: "Start", hint: j.note })),
          ...(Object.keys(PAGES) as Page[]).map((p) => ({
            id: `go:${p}`,
            label: PAGES[p].title,
            group: "Go to",
          })),
        ]}
        onRun={(id) => (id.startsWith("job:") ? runJob(id.slice(4)) : desk.go(id.slice(3) as Page))}
        demoLabel="Demo"
        demo={(shut) => (
          <>
            <RadioGroup<Role>
              label="Signed in as"
              value={role}
              onChange={(r) =>
                desk.mut((d) => {
                  d.role = r;
                  d.station = r === "pharmacist" ? "disp" : "store";
                })
              }
              options={(Object.keys(ROLE_WORD) as Role[]).map((r) => ({
                value: r,
                label: ROLE_WORD[r],
                note: ROLE_NAME[r],
              }))}
            />
            <SwitchRow
              icon={<WifiOffIcon {...ICON} className="size-4" />}
              title="No network"
              note="Witnesses sign on paper"
              checked={s.offline}
              onChange={(on) =>
                desk.mut((d) => {
                  d.offline = on;
                })
              }
            />
            <Button
              size="s"
              onClick={() => {
                arrive();
                shut();
              }}
            >
              A prescription arrives
            </Button>
          </>
        )}
        onReset={() => {
          setS(seed(role));
          setViews({});
          toasts.push("The desk is back to its start.");
        }}
        heading={
          page === "today"
            ? {
                title: `${greeting(NOW.time)}, ${firstName(me)}`,
                context: `${NOW.day} · ${ROLE_WORD[role]} at ${placeName(s.station)}`,
              }
            : page === "store"
              ? {
                  title: "Main store",
                  context: `${MEDS.filter((m) => INFO[m.id]?.levels.store || have(s, m.id, "store") > 0).length} lines · ${ugx(valueAt(s, "store"))} on the shelves · as of ${NOW.time}`,
                }
              : undefined
        }
        action={
          page === "today" ? (
            <Button tone="primary" onClick={() => setStart(true)}>
              Start
            </Button>
          ) : page === "cases" ? (
            <Button tone="primary" onClick={() => setReport(true)}>
              Report a discrepancy
            </Button>
          ) : page === "store" ? (
            <>
              <Button onClick={() => setStoreAsk("count")}>Count a shelf</Button>
              <Button onClick={() => setStoreAsk("adhoc")}>Issue without a requisition</Button>
              <Button tone="primary" onClick={() => setStoreAsk("receive")}>
                Receive a delivery
              </Button>
            </>
          ) : undefined
        }
        look="attio"
        notice="Demo desk: the people, patients, wards, batches, money and counts are invented; the medicines are real names. Prescription regimens and patient leaflet text are standard ones assumed signed for the prototype, not CSO-signed; no dose range is shown, the cold-chain band (2–8 °C) is the prototype's over a simulated sensor, and nothing here is clinical advice."
        toasts={toasts}
        dialogs={
          <>
            {recall ? <RecallDialog onClose={() => setRecall(false)} /> : null}
            <FormDialog
              open={start}
              onClose={() => setStart(false)}
              title="Start"
              description="Pick the job. It opens on the page that does it."
            >
              <Lines label="Jobs">
                {JOBS.map((j) => (
                  <Line
                    key={j.id}
                    title={j.label}
                    note={j.note}
                    action={
                      <Button size="s" aria-label={j.label} onClick={() => runJob(j.id)}>
                        Start
                      </Button>
                    }
                  />
                ))}
              </Lines>
            </FormDialog>
          </>
        }
      >
        {s.offline ? (
          <Banner title="No network" icon={<WifiOffIcon {...ICON} className="size-4" />}>
            Work carries on and is sent when the network returns. A controlled medicine is witnessed
            on paper and checked by the in-charge afterwards.
          </Banner>
        ) : null}
        {pageBody[page]}
      </DeskFrame>
    </PharmContext.Provider>
  );
}
