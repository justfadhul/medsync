/**
 * The Tether Lab Desk, drawn in the desks' shared frame the way the pharmacy desk is. It mirrors the live lab
 * (`lib/lab/places.ts`, `docs/lab/LAB-DOCUMENTATION.md`): Today and Needs you; the bench (Bench, Results,
 * Criticals, Send-outs, Downtime); quality (Quality, Equipment, Stock); and records (Register, Reports, HMIS 105,
 * Audit trail, Set-up). Everything is sample data held in page state: no reference range, critical limit, delta
 * limit or unit conversion is shown anywhere, and nothing here is clinical advice.
 */
import type { DeskPageDef } from "./desk-frame";
import type { Ask, LabState, Page, Role } from "./lab-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  ActivityIcon,
  BellRingIcon,
  BookOpenIcon,
  ClipboardListIcon,
  FlaskConicalIcon,
  HistoryIcon,
  HouseIcon,
  InboxIcon,
  LandmarkIcon,
  ListChecksIcon,
  PackageIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TruckIcon,
  WifiOffIcon,
  WrenchIcon,
} from "lucide-react";

import { Button, RadioGroup, useToasts } from "@/components/tether-kit";
import { DeskFrame, FormDialog, Line, Lines } from "./desk-frame";
import { BenchDialogs, BenchPage, CriticalsPage, ResultsPage } from "./lab-bench";
import {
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
import { MenuDialogs, MenuPage } from "./lab-menu";
import { QualityDialogs, QualityPage } from "./lab-quality";
import { AuditPage, HmisPage, RegisterPage, ReportsPage } from "./lab-records";
import { seed } from "./lab-seed";
import { SendoutDialogs, SendoutsPage } from "./lab-sendouts";
import { SetupDialogs, SetupPage } from "./lab-setup";
import { EquipmentDialogs, EquipmentPage, StockDialogs, StockPage } from "./lab-stock";
import { needs, NeedsPage, TodayPage, work } from "./lab-today";

const PAGES: Record<Page, DeskPageDef> = {
  today: { title: "Today", hue: "violet", icon: HouseIcon },
  needs: {
    title: "Needs you",
    context: "Everything waiting on a person, the most pressing first.",
    hue: "violet",
    icon: InboxIcon,
  },
  bench: {
    title: "Bench",
    context: "Specimens from receipt to release, stage by stage.",
    hue: "sky",
    icon: FlaskConicalIcon,
  },
  results: {
    title: "Results",
    context: "Released results, their snapshot and trend, and amendments.",
    hue: "sky",
    icon: ClipboardListIcon,
  },
  criticals: {
    title: "Criticals",
    context: "Critical results to phone, with read-back, until someone acknowledges.",
    hue: "sky",
    icon: BellRingIcon,
  },
  sendouts: {
    title: "Send-outs",
    context: "Specimens referred to other laboratories, and their results coming back.",
    hue: "sky",
    icon: TruckIcon,
  },
  downtime: {
    title: "Downtime",
    context: "Paper forms while the system is down, typed in afterwards, and drills.",
    hue: "sky",
    icon: WifiOffIcon,
  },
  quality: {
    title: "Quality",
    context: "Internal QC, outside schemes, nonconformities and bedside testing.",
    hue: "plum",
    icon: ShieldCheckIcon,
  },
  equipment: {
    title: "Equipment",
    context: "Machines, maintenance, calibration, temperatures and breakdowns.",
    hue: "plum",
    icon: WrenchIcon,
  },
  stock: {
    title: "Reagents and stock",
    context: "Reagents, controls and consumables, their lots and acceptance before use.",
    hue: "plum",
    icon: PackageIcon,
  },
  register: {
    title: "Register",
    context: "The daily register by section, printed from the same records.",
    hue: "slate",
    icon: BookOpenIcon,
  },
  reports: {
    title: "Reports",
    context: "The lab's indicators for a period, and downloads.",
    hue: "slate",
    icon: ActivityIcon,
  },
  hmis: {
    title: "HMIS 105",
    context: "The monthly laboratory section: count, check, sign and send.",
    hue: "slate",
    icon: LandmarkIcon,
  },
  audit: {
    title: "Audit trail",
    context: "Every act on the desk, who did it and when.",
    hue: "slate",
    icon: HistoryIcon,
  },
  setup: {
    title: "Set-up",
    context: "What waits for a signature, and the lab's signed settings. The lead's.",
    hue: "slate",
    icon: SettingsIcon,
  },
  menu: {
    title: "Test menu",
    context: "What this lab offers: whole tests by section, profiles, and where each is done.",
    hue: "slate",
    icon: ListChecksIcon,
  },
};
const GROUPS = [
  { hue: "violet", ids: ["today", "needs"] },
  { title: "Bench", hue: "sky", ids: ["bench", "results", "criticals", "sendouts", "downtime"] },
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
    id: "maint",
    label: "Log maintenance",
    note: "Equipment",
    to: ["equipment"],
    ask: { kind: "eqlog", id: "eq1" },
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
  { page: "menu", view: "profiles", label: "Hospital profiles" },
  { page: "setup", view: "settings", label: "Critical limits, ranges and delta checks" },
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
    criticals: s.alerts.filter((a) => a.state === "open").length,
    sendouts:
      s.sendouts.filter((x) => x.stage === "to_refer" || x.overdue || x.stage === "back").length +
      s.unmatched.filter((u) => !u.resolved).length,
    quality: s.ncs.filter((x) => x.status !== "closed").length,
    equipment: s.equipment.filter((e) => e.state === "down" || e.schedule.some((x) => x.overdue))
      .length,
    stock: s.lots.filter((l) => l.state === "received" || l.state === "in_acceptance").length,
    setup: s.signs.filter((g) => !g.signed).length,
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
        <Button onClick={() => setAsk({ kind: "order" })}>Ask for an order</Button>
        <Button tone="primary" onClick={() => setAsk({ kind: "stockin" })}>
          Receive a delivery
        </Button>
      </>
    ),
    downtime: (
      <>
        <Button onClick={() => setAsk({ kind: "period" })}>Record a downtime</Button>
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
        clock={`${NOW.day} · ${NOW.time} · Live`}
        footer={{ name: me, role: ROLE_WORD[role], status: "On shift" }}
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
            return /^LB-\d{4}$/.test(id) && s.specs.some((x) => x.id === id) ? `spec:${id}` : null;
          },
          foot: "A scanned label opens its specimen at once",
        }}
        onRun={(id) => {
          const [kind, key, sub] = id.split(":") as [string, string, string?];
          if (kind === "job") runJob(key);
          else if (kind === "spec" || kind === "recv") {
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
        notice="Demo desk: the people, patients, wards, machines, partners, lots and result values are invented. Test names, units and decimals come from the lab catalogue proposal (sample, not signed). No reference range, critical limit, delta limit or unit conversion is shown; QC control targets are invented for the demo; stated times are sample. Nothing here is clinical advice."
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
          </>
        }
      >
        {body[page]}
      </DeskFrame>
    </LabContext.Provider>
  );
}
