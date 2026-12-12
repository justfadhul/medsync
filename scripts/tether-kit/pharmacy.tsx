/**
 * The pharmacy desk preview, drawn in the ward doctor desk's frame. It mirrors the real workspace's places
 * (`lib/pharmacy/ia.ts`): Today, Dispense, Patients (Inpatients, Outpatients, Immunisation, Reminders), Stock
 * (Medicines and supplies, Store), Controls (Controlled drugs, Shift handover, Investigations), Records, Team and
 * Set-up. Everything is sample data held in page state: no dose, strength, range or limit is shown anywhere.
 */
import type { DeskPageDef } from "./desk-frame";
import type { Page, PharmState, Role } from "./pharmacy-data";
import type { StoreAsk } from "./pharmacy-store";
import { useState } from "react";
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

import { Banner, Button, ICON, RadioGroup, SwitchRow, useToasts } from "@/components/tether-kit";
import { DeskFrame, FormDialog, Line, Lines } from "./desk-frame";
import { CasesPage } from "./pharmacy-cases";
import { CdPage } from "./pharmacy-cd";
import { HandoverPage } from "./pharmacy-controls";
import { HOSPITAL, MEDS, NOW, placeName, ROLE_NAME, ROLE_WORD } from "./pharmacy-data";
import { PharmContext } from "./pharmacy-desk";
import { DispensePage, waitingRx } from "./pharmacy-dispense";
import { ImmunisationPage } from "./pharmacy-immunisation";
import { INFO, ugx } from "./pharmacy-med-info";
import { MedicinesPage } from "./pharmacy-medicines";
import { RemindersPage } from "./pharmacy-patients";
import { RecordsPage, TeamPage } from "./pharmacy-records";
import { seed } from "./pharmacy-seed";
import { SetupPage } from "./pharmacy-setup";
import { RecallDialog } from "./pharmacy-stock";
import { StorePage } from "./pharmacy-store";
import { have, valueAt } from "./pharmacy-store-logic";
import { TodayPage, work } from "./pharmacy-today";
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

/** The first name, for the greeting: "Joan Atim" → "Joan". */
const firstName = (name: string) => name.split(" ")[0];
export const greeting = (time: string) => {
  const h = Number(time.slice(0, 2));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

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
    today: <TodayPage places={PAGES} />,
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
