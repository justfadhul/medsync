/**
 * The pharmacy desk preview, drawn in the ward doctor desk's frame. It mirrors the real workspace's places
 * (`lib/pharmacy/ia.ts`): Today, Dispense, Patients (Inpatients, Outpatients, Immunisation, Reminders), Stock
 * (Medicines and supplies, Store), Controls (Controlled drugs, Shift handover, Investigations), Records, Team and
 * Set-up. Everything is sample data held in page state: no dose, strength, range or limit is shown anywhere.
 */
import type { DeskPageDef } from "./desk-frame";
import type { Page, PharmState, Role } from "./pharmacy-data";
import { useMemo, useState } from "react";
import {
  ArrowLeftRightIcon,
  BedDoubleIcon,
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
  ICON,
  RadioGroup,
  SwitchRow,
  Tag,
  useToasts,
} from "@/components/tether-kit";
import { DeskFrame, FormDialog, Line, Lines, Panel, Quiet, Stat, StatRow } from "./desk-frame";
import { CasesPage } from "./pharmacy-cases";
import { CdPage, HandoverPage } from "./pharmacy-controls";
import { HOSPITAL, NOW, placeName, ROLE_NAME, ROLE_WORD, STAFF } from "./pharmacy-data";
import { PharmContext, usePharm } from "./pharmacy-desk";
import { DispensePage, waitingRx } from "./pharmacy-dispense";
import {
  ImmunisationPage,
  InpatientsPage,
  OutpatientsPage,
  RemindersPage,
} from "./pharmacy-patients";
import { RecordsPage, SetupPage, TeamPage } from "./pharmacy-records";
import { seed } from "./pharmacy-seed";
import { MedicinesPage, StorePage } from "./pharmacy-stock";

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
    context: "What the wards need from pharmacy, and the round pick list.",
    hue: "sky",
    icon: BedDoubleIcon,
  },
  outpatients: {
    title: "Outpatients",
    context: "Refills coming due and antibiotic courses being followed up.",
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
    title: "Store",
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
    context: "Who is on duty, where, and who can witness.",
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

function TodayPage() {
  const { s, mut, say, go, role, me } = usePharm();
  const [others, setOthers] = useState(false);
  const all = useMemo(() => work(s), [s]);
  const mine = all.filter((w) => w.roles.includes(role));
  const rest = all.filter((w) => !w.roles.includes(role));
  const asks = s.witnessAsks.filter((w) => !w.answer);
  const answer = (id: string, a: "approved" | "declined") => {
    mut((d) => {
      d.witnessAsks.find((w) => w.id === id)!.answer = a;
    });
    say(a === "approved" ? "Approved with your sign-in." : "Declined. They are told at once.");
  };
  /** The page a piece of work opens on gives it its icon, so a row says where it leads before it is read. */
  const tile = (w: Work) => {
    const Icon = PAGES[w.to[0]].icon;
    return (
      <span className="rounded-ctl bg-tk-sunk text-tk-ink-2 inline-flex size-7 items-center justify-center">
        <Icon {...ICON} className="size-3.5" />
      </span>
    );
  };
  const row = (w: Work, i: number, own: boolean) => (
    <Line
      key={w.key}
      lead={tile(w)}
      title={w.title}
      note={w.sub}
      tags={
        (own && i === 0) || w.late || !own ? (
          <>
            {own && i === 0 ? <Tag state="live">Next up</Tag> : null}
            {w.late ? <Tag state="doing">Late</Tag> : null}
            {own ? null : <Tag>{w.roles.map((r) => ROLE_WORD[r]).join(", ")}</Tag>}
          </>
        ) : undefined
      }
      meta={w.group}
      action={
        <Button
          size="s"
          tone={own && i === 0 ? "primary" : "ghost"}
          aria-label={`Open: ${w.title}`}
          onClick={() => go(...w.to)}
        >
          Open
        </Button>
      }
    />
  );
  return (
    <>
      <StatRow>
        <Stat label="Prescriptions waiting" value={waitingRx(s.rx).length} />
        <Stat label="Ready to collect" value={s.rx.filter((r) => r.stage === "ready").length} />
        <Stat label="Handed over today" value={s.rx.filter((r) => r.stage === "done").length} />
        <Stat label="Late, across the pharmacy" value={all.filter((w) => w.late).length} />
      </StatRow>
      <div className="grid items-start gap-6 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            title="Your work"
            count={mine.length}
            aside={`${ROLE_WORD[role]} · late first, then in the order it arrived`}
          >
            {mine.length ? (
              <Lines label="Your work">{mine.map((w, i) => row(w, i, true))}</Lines>
            ) : (
              <Quiet>Nothing is waiting for you. New work appears here as it arrives.</Quiet>
            )}
          </Panel>
          <Panel
            title="For other roles on shift"
            count={rest.length}
            aside="Shown so nothing is invisible; each belongs to someone else."
            actions={
              <Button
                size="s"
                tone="ghost"
                aria-expanded={others}
                onClick={() => setOthers((x) => !x)}
              >
                {others ? "Hide" : "Show"}
              </Button>
            }
          >
            {others ? (
              rest.length ? (
                <Lines label="For other roles">{rest.map((w, i) => row(w, i, false))}</Lines>
              ) : (
                <Quiet>Nothing is waiting for the other roles.</Quiet>
              )
            ) : (
              <Quiet>
                {rest.length} {rest.length === 1 ? "item" : "items"} for the store keeper and the
                in-charge.
              </Quiet>
            )}
          </Panel>
        </div>
        <aside className="flex min-w-0 flex-col gap-6" aria-label="Asks and who is on shift">
          <Panel
            title="Asked to witness"
            count={asks.length}
            aside={asks.length ? "Approve with your own sign-in." : undefined}
          >
            {asks.length ? (
              <Lines label="Asked to witness">
                {asks.map((w) => (
                  <Line
                    key={w.id}
                    lead={<Avatar name={w.from} size="s" />}
                    title={w.summary}
                    note={`Asked by ${w.from} · read it against what is in front of you`}
                    action={
                      <span className="flex w-full flex-wrap gap-1.5 pt-1">
                        <Button size="s" tone="primary" onClick={() => answer(w.id, "approved")}>
                          Approve as {me}
                        </Button>
                        <Button size="s" tone="ghost" onClick={() => answer(w.id, "declined")}>
                          Decline
                        </Button>
                      </span>
                    }
                  />
                ))}
              </Lines>
            ) : (
              <Quiet>No one is waiting for you to witness.</Quiet>
            )}
          </Panel>
          <Panel title="On shift" count={STAFF.length}>
            <Lines label="On shift">
              {STAFF.map((p) => (
                <Line
                  key={p.name}
                  lead={<Avatar name={p.name} size="s" />}
                  title={p.name === me ? `${p.name} (you)` : p.name}
                  note={`${p.role} · ${p.shift}`}
                />
              ))}
            </Lines>
          </Panel>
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
    store: <StorePage />,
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
        onGo={(p) => desk.go(p)}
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
        action={
          page === "today" ? (
            <Button tone="primary" onClick={() => setStart(true)}>
              Start
            </Button>
          ) : page === "cases" ? (
            <Button tone="primary" onClick={() => setReport(true)}>
              Report a discrepancy
            </Button>
          ) : undefined
        }
        look="attio"
        notice="Demo desk: the people, patients, wards, batches, money and counts are invented; the medicines are real names with no strength. No dose, strength, range or limit is shown, and nothing here is clinical advice."
        toasts={toasts}
        dialogs={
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
