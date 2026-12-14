/**
 * The Tether Lab Desk, drawn in the desks' shared frame the way the pharmacy desk is. It mirrors the live lab
 * (`lib/lab/places.ts`, `docs/lab/LAB-DOCUMENTATION.md`): Today and Needs you; the bench (Bench, Results,
 * Criticals, Send-outs, Downtime); quality (Quality, Equipment, Stock); and records (Register, Reports, HMIS 105,
 * Audit trail, Set-up). Everything is sample data held in page state. Reference ranges and critical limits are a
 * published sample, not CSO-signed; no delta limit is set, and nothing here is clinical advice.
 */
import type { DeskPageDef } from "./desk-frame";
import type { Ask, LabState, Page, Role } from "./lab-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  ActivityIcon,
  ArchiveIcon,
  BellRingIcon,
  BookOpenIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  DropletIcon,
  FlaskConicalIcon,
  HistoryIcon,
  HouseIcon,
  InboxIcon,
  LandmarkIcon,
  ListChecksIcon,
  MicroscopeIcon,
  PackageIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SyringeIcon,
  TruckIcon,
  WifiOffIcon,
  WrenchIcon,
} from "lucide-react";

import { Button, RadioGroup, useToasts } from "@/components/tether-kit";
import { DeskFrame, FormDialog, Line, Lines } from "./desk-frame";
import { BenchDialogs, BenchPage, CriticalsPage, ResultsPage } from "./lab-bench";
import {
  HELD_LOT,
  HOSPITAL,
  LabContext,
  LEAD_ONLY,
  NOW,
  ptLine,
  PTS,
  ROLE_NAME,
  ROLE_WORD,
  STAGE_WORD,
  test,
  WARDS,
} from "./lab-data";
import { DowntimeDialogs, DowntimePage } from "./lab-downtime";
import { dtCount, liveDowntime } from "./lab-downtime-data";
import { DowntimeStrip, goOffline } from "./lab-downtime-views";
import { EquipmentDialogs, EquipmentPage } from "./lab-equipment";
import { HmisPage } from "./lab-hmis";
import { MenuDialogs, MenuPage } from "./lab-menu";
import { MicroPage } from "./lab-micro";
import { SPEC_WORD } from "./lab-micro-data";
import { MicroDialogs } from "./lab-micro-dialogs";
import { OrdersPage } from "./lab-orders";
import { OrdersDialogs } from "./lab-orders-dialogs";
import { QualityDialogs, QualityPage } from "./lab-quality";
import { AuditPage, RegisterPage, ReportsPage } from "./lab-records";
import { ReportDialogs } from "./lab-report";
import { RequestDialogs } from "./lab-request";
import { SchedulePage } from "./lab-schedule";
import { gapsAhead, onNow, schedOf } from "./lab-schedule-data";
import { ScheduleDialogs } from "./lab-schedule-dialogs";
import { seed } from "./lab-seed";
import { SendoutDialogs, SendoutsPage } from "./lab-sendouts";
import { SetupDialogs, SetupPage } from "./lab-setup";
import { StockDialogs, StockPage } from "./lab-stock";
import { StoragePage } from "./lab-storage";
import { storeCount } from "./lab-storage-data";
import { StorageDialogs } from "./lab-storage-dialogs";
import { eqOverdue, needs, NeedsPage, openCriticals, TodayPage, work } from "./lab-today";
import { TransfusionDialogs, TransfusionPage } from "./lab-transfusion";
import { stageOf } from "./lab-transfusion-data";

const PAGES: Record<Page, DeskPageDef> = {
  today: { title: "Today", hue: "violet", icon: HouseIcon },
  needs: {
    title: "Needs you",
    hue: "violet",
    icon: InboxIcon,
  },
  bench: {
    title: "Bench",
    hue: "sky",
    icon: FlaskConicalIcon,
  },
  results: {
    title: "Results",
    hue: "sky",
    icon: ClipboardListIcon,
  },
  criticals: {
    title: "Criticals",
    hue: "sky",
    icon: BellRingIcon,
  },
  micro: {
    title: "Microbiology",
    hue: "sky",
    icon: MicroscopeIcon,
  },
  sendouts: {
    title: "Send-outs",
    hue: "sky",
    icon: TruckIcon,
  },
  downtime: {
    title: "Downtime",
    hue: "sky",
    icon: WifiOffIcon,
  },
  transfusion: {
    title: "Blood transfusion",
    hue: "sky",
    icon: DropletIcon,
  },
  quality: {
    title: "Quality",
    hue: "plum",
    icon: ShieldCheckIcon,
  },
  equipment: {
    title: "Equipment",
    hue: "plum",
    icon: WrenchIcon,
  },
  stock: {
    title: "Reagents and stock",
    hue: "plum",
    icon: PackageIcon,
  },
  register: {
    title: "Register",
    hue: "slate",
    icon: BookOpenIcon,
  },
  reports: {
    title: "Reports",
    hue: "slate",
    icon: ActivityIcon,
  },
  hmis: {
    title: "HMIS 105",
    hue: "slate",
    icon: LandmarkIcon,
  },
  audit: {
    title: "Audit trail",
    hue: "slate",
    icon: HistoryIcon,
  },
  setup: {
    title: "Set-up",
    hue: "slate",
    icon: SettingsIcon,
  },
  menu: {
    title: "Test menu",
    hue: "slate",
    icon: ListChecksIcon,
  },
  orders: {
    title: "Ward orders",
    hue: "sky",
    icon: SyringeIcon,
  },
  schedule: { title: "Schedule", hue: "violet", icon: CalendarDaysIcon },
  storage: {
    title: "Sample storage",
    hue: "sky",
    icon: ArchiveIcon,
  },
};
const GROUPS = [
  { hue: "violet", ids: ["today", "needs", "schedule"] },
  {
    title: "Bench",
    hue: "sky",
    ids: [
      "orders",
      "bench",
      "results",
      "criticals",
      "micro",
      "sendouts",
      "downtime",
      "transfusion",
      "storage",
    ],
  },
  { title: "Quality", hue: "plum", ids: ["quality", "equipment", "stock"] },
  {
    title: "Records",
    hue: "slate",
    ids: ["register", "reports", "hmis", "audit", "setup", "menu"],
  },
] as const;

/** The jobs the shell's Start offers, each sent to the page that does it. */
const JOBS: { id: string; label: string; note: string; to: [Page, string?]; ask?: Ask }[] = [
  {
    id: "receive",
    label: "Receive a specimen",
    note: "Bench · scan or type the label",
    to: ["bench", "to_receive"],
    ask: { kind: "receive" },
  },
  {
    id: "result",
    label: "Enter results",
    note: "Bench · On the analyser",
    to: ["bench", "analyser"],
  },
  {
    id: "qc",
    label: "Record a QC run",
    note: "Quality · QC plans and runs",
    to: ["quality", "iqc"],
    ask: { kind: "qcrun" },
  },
  {
    id: "paper",
    label: "Enter paper forms",
    note: "Downtime · forms from the last downtime",
    to: ["downtime", "enter"],
  },
  {
    id: "manifest",
    label: "Pack a manifest",
    note: "Send-outs · Manifests",
    to: ["sendouts", "manifests"],
  },
  {
    id: "nc",
    label: "Raise a nonconformity",
    note: "Quality · Nonconformities",
    to: ["quality", "nc"],
    ask: { kind: "nc" },
  },
  {
    id: "stockin",
    label: "Receive a delivery",
    note: "Reagents and stock",
    to: ["stock"],
    ask: { kind: "stockin" },
  },
  {
    id: "txo",
    label: "Emergency group O",
    note: "Blood transfusion · uncrossmatched",
    to: ["transfusion", "requests"],
    ask: { kind: "tx_emergency" },
  },
  {
    id: "maint",
    label: "Log maintenance",
    note: "Equipment",
    to: ["equipment"],
    ask: { kind: "eqlog", id: "eq1" },
  },
  {
    id: "swap",
    label: "Ask for a shift swap",
    note: "Schedule · the lead approves",
    to: ["schedule", "swaps"],
    ask: { kind: "sc_swap" },
  },
];

/** Places the palette can open directly, a page's own view included (the canvas's "Where every menu item went"). */
const GOTO: { page: Page; view?: string; label: string }[] = [
  ...(Object.keys(PAGES) as Page[]).map((page) => ({ page, label: PAGES[page].title })),
  { page: "bench", view: "to_receive", label: "To receive" },
  { page: "bench", view: "analyser", label: "To result (on the analyser)" },
  { page: "bench", view: "verify", label: "Preliminary, to verify" },
  { page: "bench", view: "released", label: "Released today" },
  { page: "bench", view: "rejected", label: "Rejected" },
  { page: "quality", view: "today", label: "Quality today" },
  { page: "quality", view: "iqc", label: "QC plans and runs" },
  { page: "quality", view: "nc", label: "Nonconformities" },
  { page: "sendouts", view: "match", label: "Waiting for a match" },
  { page: "downtime", view: "enter", label: "Enter paper forms" },
  { page: "menu", view: "menu", label: "Tests by section" },
  { page: "micro", view: "work", label: "Culture worklist" },
  { page: "micro", view: "abg", label: "Antibiogram" },
  { page: "micro", view: "whonet", label: "WHONET export" },
  { page: "menu", view: "profiles", label: "Hospital profiles" },
  { page: "setup", view: "settings", label: "Critical limits, ranges and delta checks" },
  { page: "transfusion", view: "inventory", label: "Blood units and stock by group" },
  { page: "transfusion", view: "reactions", label: "Haemovigilance" },
  { page: "orders", view: "collect", label: "Collection list" },
  { page: "orders", view: "labels", label: "Specimen labels" },
  { page: "orders", view: "reception", label: "Reception check and rejection rate" },
  { page: "schedule", view: "calendar", label: "Lab calendar: jobs today and this week" },
  { page: "schedule", view: "cover", label: "Who can work where" },
  { page: "schedule", view: "swaps", label: "Swaps, leave and changes" },
  { page: "storage", view: "store", label: "Samples to store" },
  { page: "storage", view: "find", label: "Find a stored sample" },
  { page: "storage", view: "dispose", label: "Due for disposal" },
];

const greeting = (time: string) => {
  const h = Number(time.slice(0, 2));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export function LabSite() {
  const [s, setS] = useState<LabState>(() => seed());
  const [page, setPage] = useState<Page>("today");
  const [views, setViews] = useState<Partial<Record<Page, string>>>({});
  const [ask, setAsk] = useState<Ask>(null);
  const toasts = useToasts();
  const role = s.role;
  const me = ROLE_NAME[role];
  const mut = (fn: (d: LabState) => void) =>
    setS((prev) => {
      const d = structuredClone(prev);
      fn(d);
      return d;
    });
  const go = (p: Page, v?: string) => {
    if (v) setViews((x) => ({ ...x, [p]: v }));
    setPage(p);
    window.scrollTo(0, 0);
  };
  const desk = {
    s,
    mut,
    say: (text: string) => toasts.push(text),
    go,
    view: (p: Page, first: string) => views[p] ?? first,
    setView: (p: Page, v: string) => setViews((x) => ({ ...x, [p]: v })),
    ask,
    setAsk,
    role,
    me,
    lead: role === "lead",
  };
  const all = needs(s);
  const n = (st: string) => s.specs.filter((x) => x.stage === st).length;
  const counts: Partial<Record<Page, number>> = {
    today: work(s).filter((w) => w.roles.includes(role)).length,
    needs: all.length,
    bench: n("to_receive") + n("verify") + n("release"),
    criticals: openCriticals(s),
    micro: s.micro.cultures.filter((c) => c.crit?.state === "open").length,
    sendouts:
      s.sendouts.filter(
        (x) =>
          !x.filed &&
          x.problem?.outcome !== "cancelled" &&
          (x.stage === "to_refer" || x.overdue || (x.stage === "back" && !x.result)),
      ).length + s.unmatched.filter((u) => !u.resolved).length,
    quality: s.ncs.filter((x) => x.status !== "closed").length,
    equipment: s.equipment.filter((e) => e.state === "down" || eqOverdue(e)).length,
    stock: s.lots.filter((l) => HELD_LOT.includes(l.state)).length,
    setup: s.signs.filter((g) => !g.done && !g.returned).length,
    orders: s.pre.orders.filter((o) => ["new", "queried", "to_collect"].includes(o.state)).length,
    downtime: dtCount(s),
    /* Coverage problems still ahead today, and swaps waiting for the lead. */
    schedule:
      gapsAhead(s, 1).length +
      (role === "lead" ? schedOf(s).swaps.filter((x) => x.state === "asked").length : 0),
    transfusion:
      s.tx.requests.filter((r) =>
        ["received", "grouped", "screened", "crossmatched", "ready"].includes(stageOf(s.tx, r)),
      ).length + s.tx.reactions.filter((r) => r.state !== "closed").length,
    storage: storeCount(s),
  };
  const runJob = (id: string) => {
    const j = JOBS.find((x) => x.id === id);
    if (!j) return;
    setAsk(null);
    go(...j.to);
    if (j.ask) setAsk(j.ask);
  };
  const arrive = () => {
    mut((d) => {
      d.sim += 1;
      const tid = ["ca", "mg", "ck", "pcv"][d.sim % 4]!;
      d.specs.unshift({
        id: `LB-${4130 + d.sim}`,
        pt: ["p4", "p6", "p8", "p1"][d.sim % 4]!,
        test: tid,
        from: WARDS[d.sim % WARDS.length]!,
        urgent: d.sim % 2 === 1,
        collected: NOW.time,
        stage: "to_receive",
        waited: 0,
      });
    });
    toasts.push("A specimen arrived at the bench.");
  };
  const body: Record<Page, ReactNode> = {
    today: <TodayPage places={PAGES} />,
    needs: <NeedsPage places={PAGES} />,
    bench: <BenchPage />,
    results: <ResultsPage />,
    criticals: <CriticalsPage />,
    sendouts: <SendoutsPage />,
    downtime: <DowntimePage />,
    quality: <QualityPage />,
    equipment: <EquipmentPage />,
    stock: <StockPage />,
    register: <RegisterPage />,
    reports: <ReportsPage />,
    hmis: <HmisPage />,
    audit: <AuditPage />,
    setup: <SetupPage />,
    menu: <MenuPage />,
    transfusion: <TransfusionPage />,
    micro: <MicroPage />,
    orders: <OrdersPage />,
    schedule: <SchedulePage />,
    storage: <StoragePage />,
  };
  const actions: Partial<Record<Page, ReactNode>> = {
    menu: (
      <>
        <Button
          disabledReason={desk.lead ? undefined : LEAD_ONLY}
          onClick={() => setAsk({ kind: "menu_start" })}
        >
          Start from your level
        </Button>
        <Button
          tone="primary"
          disabledReason={desk.lead ? undefined : LEAD_ONLY}
          onClick={() => setAsk({ kind: "menu_add" })}
        >
          Add tests
        </Button>
      </>
    ),
    schedule: (
      <>
        <Button onClick={() => setAsk({ kind: "sc_print", week: 0 })}>Print the rota</Button>
        <Button
          disabledReason={desk.lead ? undefined : LEAD_ONLY}
          onClick={() => setAsk({ kind: "sc_away" })}
        >
          Add leave or training
        </Button>
        <Button tone="primary" onClick={() => setAsk({ kind: "sc_swap" })}>
          Ask for a swap
        </Button>
      </>
    ),
    today: (
      <Button tone="primary" onClick={() => setAsk({ kind: "start" })}>
        Start
      </Button>
    ),
    bench: (
      <Button tone="primary" onClick={() => setAsk({ kind: "receive" })}>
        Receive a specimen
      </Button>
    ),
    quality: (
      <>
        <Button onClick={() => setAsk({ kind: "nc" })}>Raise a nonconformity</Button>
        <Button tone="primary" onClick={() => setAsk({ kind: "qcrun" })}>
          Record a QC run
        </Button>
      </>
    ),
    equipment: (
      <Button tone="primary" onClick={() => setAsk({ kind: "eqlog", id: "eq1" })}>
        Log maintenance
      </Button>
    ),
    stock: (
      <>
        <Button onClick={() => setAsk({ kind: "order" })}>Ask for a delivery</Button>
        <Button tone="primary" onClick={() => setAsk({ kind: "stockin" })}>
          Receive a delivery
        </Button>
      </>
    ),
    transfusion: (
      <>
        <Button onClick={() => setAsk({ kind: "tx_emergency" })}>Emergency group O</Button>
        <Button onClick={() => setAsk({ kind: "tx_reaction" })}>Report a reaction</Button>
        <Button onClick={() => setAsk({ kind: "tx_receive" })}>Receive units</Button>
        <Button tone="primary" onClick={() => setAsk({ kind: "tx_new" })}>
          New request
        </Button>
      </>
    ),
    orders: (
      <Button tone="primary" onClick={() => setAsk({ kind: "lab_request" })}>
        New request
      </Button>
    ),
    storage: (
      <Button tone="primary" onClick={() => setAsk({ kind: "st", act: "store" })}>
        Store samples
      </Button>
    ),
    downtime: (
      <>
        <Button
          disabledReason={desk.lead ? undefined : LEAD_ONLY}
          onClick={() => setAsk({ kind: "dt", act: "declare" })}
        >
          Declare a downtime
        </Button>
        <Button tone="primary" onClick={() => go("downtime", "enter")}>
          Enter paper forms
        </Button>
      </>
    ),
  };
  return (
    <LabContext.Provider value={desk}>
      <DeskFrame<Page>
        label="Lab desk"
        mark="Lb"
        title="Laboratory"
        sub={HOSPITAL}
        pages={PAGES}
        groups={GROUPS}
        counts={counts}
        page={page}
        onGo={(p) => go(p)}
        clock={`${NOW.day} · ${NOW.time} · ${s.dt.offline ? "Offline" : liveDowntime(s) ? "Downtime" : "Live"}`}
        footer={{
          name: me,
          role: ROLE_WORD[role],
          status: onNow(s).some((p) => p.name === me) ? "On shift" : "Off shift",
        }}
        find={{
          label: "Scan or search",
          placeholder: "Scan a specimen label, or search for a page or a job",
          empty: "Nothing matches. Try a specimen number, a page or a job.",
        }}
        commands={[
          ...s.specs.map((x) => ({
            id: `spec:${x.id}`,
            label: `${x.id} · ${ptLine(x.pt)} · ${test(x.test).name}`,
            group: "Specimens",
            hint: STAGE_WORD[x.stage],
            alt: x.stage === "to_receive" ? { id: `recv:${x.id}`, label: "Receive" } : undefined,
          })),
          ...s.specs
            .filter((x) => x.stage === "to_receive")
            .map((x) => ({
              id: `recv:${x.id}`,
              label: `Receive ${x.id}`,
              group: "Do",
              hint: `${PTS[x.pt]!.name} · ${test(x.test).name}`,
              kbd: "Ctrl ↵",
            })),
          ...s.tx.requests.map((r) => ({
            id: `tx:${r.id}`,
            label: `${r.id} · blood transfusion request`,
            group: "Transfusion",
            hint: r.ward,
          })),
          ...s.micro.cultures.map((c) => ({
            id: `cul:${c.id}`,
            label: `${c.id} · ${ptLine(c.pt)} · ${SPEC_WORD[c.type]}`,
            group: "Cultures",
          })),
          ...JOBS.map((j) => ({ id: `job:${j.id}`, label: j.label, group: "Do", hint: j.note })),
          ...GOTO.map((g) => ({
            id: `go:${g.page}:${g.view ?? ""}`,
            label: g.view ? `${PAGES[g.page].title} · ${g.label}` : PAGES[g.page].title,
            group: "Go to",
            hint: g.view ? PAGES[g.page].title : undefined,
          })),
        ]}
        scan={{
          match: (q) => {
            const id = q.trim().toUpperCase();
            if (/^MB-\d{4}$/.test(id) && s.micro.cultures.some((x) => x.id === id))
              return `cul:${id}`;
            return /^LB-\d{4}$/.test(id) && s.specs.some((x) => x.id === id) ? `spec:${id}` : null;
          },
          foot: "A scanned label opens its specimen at once",
        }}
        onRun={(id) => {
          const [kind, key, sub] = id.split(":") as [string, string, string?];
          if (kind === "job") runJob(key);
          else if (kind === "cul") go("micro", key);
          else if (kind === "tx") {
            go("transfusion", "requests");
            setAsk({ kind: "tx_req", id: key });
          } else if (kind === "spec" || kind === "recv") {
            const sp = s.specs.find((x) => x.id === key);
            if (!sp) return;
            if (sp.stage === "released") go("results", `open:${sp.id}`);
            else go("bench", `${sp.stage}|${sp.id}`);
            if (kind === "recv") setAsk({ kind: "receive", id: sp.id });
          } else go(key as Page, sub || undefined);
        }}
        demoLabel="Demo"
        demo={(shut) => (
          <>
            <RadioGroup<Role>
              label="Signed in as"
              value={role}
              onChange={(r) =>
                mut((d) => {
                  d.role = r;
                })
              }
              options={(Object.keys(ROLE_WORD) as Role[]).map((r) => ({
                value: r,
                label: ROLE_WORD[r],
                note: ROLE_NAME[r],
              }))}
            />
            <Button
              size="s"
              onClick={() => {
                arrive();
                shut();
              }}
            >
              A specimen arrives
            </Button>
            <Button
              size="s"
              onClick={() => {
                mut((d) => {
                  d.menu.entries = {};
                  d.menu.level = null;
                });
                go("menu", "menu");
                shut();
              }}
            >
              Empty the test menu
            </Button>
            <Button
              size="s"
              disabledReason={s.dt.offline ? "This computer is already offline" : undefined}
              onClick={() => {
                mut((d) => goOffline(d, me));
                go("downtime", "offline");
                shut();
              }}
            >
              Lose the network
            </Button>
          </>
        )}
        onReset={() => {
          setS(seed(role));
          setViews({});
          setAsk(null);
          toasts.push("The desk is back to its sample start.");
        }}
        heading={
          page === "today"
            ? {
                title: `${greeting(NOW.time)}, ${me.split(" ")[0]}`,
                context: `${NOW.day} · ${ROLE_WORD[role]} on the bench`,
              }
            : undefined
        }
        action={actions[page]}
        look="attio"
        notice="Demo desk: the people, patients, wards, machines, the private referral partner, lots and result values are invented. Test names, units, decimals and result word lists come from the lab catalogue proposal (sample, not signed). Reference ranges and critical limits are a published sample, not CSO-signed: ranges from the Leeds Blood Sciences reference range database v3.20 (2026; transferrin saturation from Maidstone and Tunbridge Wells, 2025), critical limits from the Royal College of Pathologists G158 v2 (May 2026). No delta limit is set, so delta checks are off; HMIS 105 rows for the common tests are a sample mapping, not signed; haemoglobin, MCHC and haematocrit ranges are converted from the source's units by an exact factor and say so; QC control targets are invented for the demo; stated times are sample; the lab contact line on reports is invented. Blood transfusion: patients, people, donation numbers and the regional blood bank are invented; compatibility, sample, storage and time-out-of-fridge rules are a published sample, not CSO-signed, from WHO The Clinical Use of Blood (2001), the BSH pre-transfusion guideline (2012) and platelet guideline (2016), SHOT and Victoria's emergency group O guidance; reaction words from ISBT; stock levels are the lab's own. Microbiology: cultures, zone diameters, MICs and the past year's isolates are invented; organisms and antibiotics are real; S, I, SDD and R come only from CLSI M100, 36th edition (2026), read from CLSI's free Breakpoint Implementation Toolkit (February 2026) with tables and disk contents from the AMR R package's CLSI 2026 rows, a published sample, not CSO-signed; breakpoints no open source gave are left unset and chosen by hand; intrinsic resistance is not loaded; the disk method is as the ICMR bacteriology SOP (2015) states it; the cascade rule is a sample. Ward orders: requests, requesters, rounds, collectors, label prints and the past week's reception counts are invented; tubes and containers come from the catalogue proposal (sample); acceptance criteria are a published sample, not CSO-signed, from the WHO LQMS handbook (2011), the South African NHLS Handbook (2015) and WHO's phlebotomy guidelines (2010), and only the four age limits that NHLS gives are set. Equipment: the register, serials, suppliers, contracts, authorised users, modules, faults, decontamination, spares, LIS links, power events and room readings are invented; GeneXpert module calibration (2,000 tests or 12 months) is from Cepheid's Xpert Calibration Kit insert 301-1520 Rev C; room and fridge bands from the EMHS Manual 2023; incubator and water bath bands are the lab's own sample setting. Send-outs: referrals, couriers, hub and partner staff, logger readings, partner references, 90-day figures, turnaround targets, EQA notes, fees and invoices are invented (fees in UGX are demo, not a price list); the hub and the private partner are invented, the national laboratories are named but nothing is claimed about their accreditation; transit stability is a published sample, not CSO-signed, from WHO HIV viral load testing considerations (2014), the Roche cobas HIV-1 instructions in WHO PQ report PQDx 0710-118-00 and the Cepheid Xpert MTB/RIF Ultra instructions 301-5987 Rev M, and left unset where no source was read. Stock: item names and pack sizes follow the MoH stock status report (2019); unit prices, the NMS credit line, tests run, lots and opening dates are invented; in-use stability is only what a user types from the kit insert; hazards are from the makers' SDSs named on each item; the monthly report follows the HMIS 105 section 6 data elements. Downtime: continuity plans, owners, contacts, extensions, the kit and the offline sync are invented for the demo; no timing rule is set. HMIS: the register's past lines (October to December) are invented; HMIS 105 rows are a research transcription of the September 2019 print, every eHMIS / DHIS2 ID is unset because none was verified, and row mappings and the outlier rule are a sample, not signed; due dates from the MoH HMIS manual (2010) and the IDSR guidelines (2021). Quality: kit lots, control readings, documents, review notes and SLIPTA scores are invented; SLIPTA section points and star bands are from the WHO AFRO SLIPTA checklist v2:2015, review inputs from ISO 15189:2022 8.9.2, and allowable total error from the CLIA acceptance limits (42 CFR 493.931, in force 2024), a published sample, not CSO-signed, left unset where CLIA lists none. Lab request form: the questions, which tests share a tube and the check wording are a sample, not CSO-signed; the 72-hour antibiotic question is the owner's wording; volumes show only where the catalogue's specimen text gives one. Register and reports: receipt and release times, urgency, who released, critical calls (no values), amendments and paper entry on the past register lines are invented by a seeded generator; turnaround is judged only against the sample stated times, and no critical call target is set. Schedule: the rota, its two evening and night staff, leave, training, swaps and the change history are invented; shift times, the benches each shift must cover, the hub rider's days and the Friday stock count are the lab's own sample setting; who may work a bench comes from the desk's equipment authorisations and competency records. Sample storage: units, racks, boxes, stored samples, holds, retrievals, disposals and the waste methods are invented, and Specimen fridge 1 is a demo register entry; retention periods are a published sample, not CSO-signed, from the Royal College of Pathologists and IBMS G031, The retention and storage of pathological records and specimens, 6th edition (October 2025), left unset where it gives none; add-on stability is not set. Nothing here is clinical advice."
        toasts={toasts}
        dialogs={
          <>
            <FormDialog
              open={ask?.kind === "start"}
              onClose={() => setAsk(null)}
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
            <BenchDialogs />
            <SendoutDialogs />
            <DowntimeDialogs />
            <QualityDialogs />
            <EquipmentDialogs />
            <StockDialogs />
            <SetupDialogs />
            <MenuDialogs />
            <ReportDialogs />
            <TransfusionDialogs />
            <MicroDialogs />
            <OrdersDialogs />
            <RequestDialogs />
            <ScheduleDialogs />
            <StorageDialogs />
          </>
        }
      >
        <DowntimeStrip here={page === "downtime"} />
        {body[page]}
      </DeskFrame>
    </LabContext.Provider>
  );
}

/** For the lab manual (lab-manual*.tsx): the pages, the side menu groups and the Start jobs. */
export { GROUPS as LAB_GROUPS, JOBS as LAB_JOBS, PAGES as LAB_PAGES };
