/**
 * The lab desk preview, drawn in the ward doctor desk's frame. It mirrors the real workspace's six places
 * (`lib/lab/places.ts`): Today, Bench, Send-outs, Quality, Reports and Set-up, with Needs you beside Today.
 * Everything is sample data held in page state: no reference range, critical limit, delta limit or QC limit is
 * shown anywhere. Nothing on the desk is green, and red is kept for a critical result.
 */
import type { DeskPageDef } from "./desk-frame";
import type { Ask, LabState, Page, Role } from "./lab-data";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  FileTextIcon,
  FlaskConicalIcon,
  HouseIcon,
  InboxIcon,
  SettingsIcon,
  ShieldCheckIcon,
  TruckIcon,
} from "lucide-react";

import { Button, RadioGroup, useToasts } from "@/components/tether-kit";
import { DeskFrame } from "./desk-frame";
import { BenchDialogs, BenchPage, needs, NeedsPage, TodayPage } from "./lab-bench";
import { HOSPITAL, LabContext, NOW, ROLE_NAME, ROLE_WORD, seed } from "./lab-data";
import { QualityDialogs, QualityPage, SetupPage } from "./lab-quality";
import { ReportsPage, SendoutDialogs, SendoutsPage } from "./lab-sendouts";

const PAGES: Record<Page, DeskPageDef> = {
  today: {
    title: "Today",
    context: "The bench at a glance, critical results, and what cannot wait.",
    hue: "violet",
    icon: HouseIcon,
  },
  needs: {
    title: "Needs you",
    context: "Everything waiting on a person, the most pressing first.",
    hue: "violet",
    icon: InboxIcon,
  },
  bench: {
    title: "Bench",
    context: "Specimens to receive, results to enter, review and release.",
    hue: "sky",
    icon: FlaskConicalIcon,
  },
  sendouts: {
    title: "Send-outs",
    context: "Specimens sent to other laboratories, and their results coming back.",
    hue: "sky",
    icon: TruckIcon,
  },
  quality: {
    title: "Quality",
    context: "Controls, lots, equipment, outside schemes, bedside testing and nonconformities.",
    hue: "plum",
    icon: ShieldCheckIcon,
  },
  reports: {
    title: "Reports",
    context: "Indicators, the daily register, HMIS 105 and downloads.",
    hue: "plum",
    icon: FileTextIcon,
  },
  setup: {
    title: "Set-up",
    context: "What waits for the lab lead's signature, and the six groups of settings.",
    hue: "slate",
    icon: SettingsIcon,
  },
};
const GROUPS = [
  { hue: "violet", ids: ["today", "needs"] },
  { hue: "sky", ids: ["bench", "sendouts"] },
  { hue: "plum", ids: ["quality", "reports"] },
  { hue: "slate", ids: ["setup"] },
] as const;

/** Where a "Needs you" action lands when it is run from the palette or another page. */
const JOBS: { id: string; label: string; note: string; to: [Page, string?]; ask?: Ask }[] = [
  {
    id: "receive",
    label: "Receive specimens",
    note: "Bench, To receive",
    to: ["bench", "to_receive"],
  },
  { id: "result", label: "Enter results", note: "Bench, To result", to: ["bench", "to_result"] },
  {
    id: "downtime",
    label: "Enter a result from paper",
    note: "Bench, Downtime entry",
    to: ["bench", "downtime"],
    ask: { kind: "downtime" },
  },
  {
    id: "manifest",
    label: "Pack a manifest",
    note: "Send-outs, Board",
    to: ["sendouts", "board"],
    ask: { kind: "manifest" },
  },
  {
    id: "qc",
    label: "Record a QC run",
    note: "Quality, QC runs",
    to: ["quality", "runs"],
    ask: { kind: "qcrun" },
  },
  {
    id: "nc",
    label: "Raise a nonconformity",
    note: "Quality, Nonconformities",
    to: ["quality", "ncs"],
    ask: { kind: "nc" },
  },
];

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
  const open = (st: string) => s.specs.filter((x) => x.stage === st).length;
  const counts: Partial<Record<Page, number>> = {
    needs: all.length,
    bench: open("to_receive") + open("to_result") + open("prelim"),
    sendouts:
      s.sendouts.filter((x) => x.stage === "to_pack" || x.overdue).length +
      s.unmatched.filter((u) => !u.matched).length,
    quality:
      all.filter((n) => n.kind === "Quality").length +
      s.ncs.filter((n) => n.status === "open").length,
    setup: s.signs.filter((g) => !g.signed).length,
  };
  const runJob = (id: string) => {
    const j = JOBS.find((x) => x.id === id);
    if (!j) return;
    go(...j.to);
    if (j.ask) setAsk(j.ask);
  };
  const arrive = () => {
    mut((d) => {
      d.sim += 1;
      d.specs.unshift({
        id: `LB-${4120 + d.sim}`,
        pt: ["p4", "p6", "p8", "p1"][d.sim % 4]!,
        test: ["a", "b", "d", "f"][d.sim % 4]!,
        from: d.sim % 2 ? "Sample Ward A" : "Medical outpatients",
        urgent: d.sim % 2 === 1,
        collected: NOW.time,
        stage: "to_receive",
      });
    });
    toasts.push("A specimen arrived at the bench.");
  };
  const body: Record<Page, ReactNode> = {
    today: <TodayPage />,
    needs: <NeedsPage />,
    bench: <BenchPage />,
    sendouts: <SendoutsPage />,
    quality: <QualityPage />,
    reports: <ReportsPage />,
    setup: <SetupPage />,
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
          ...s.specs
            .filter(
              (x) => x.stage === "to_receive" || x.stage === "to_result" || x.stage === "prelim",
            )
            .map((x) => ({
              id: `spec:${x.id}`,
              label: x.id,
              group: "Specimens",
              hint: x.stage === "to_receive" ? "Receive" : "Result",
            })),
          ...JOBS.map((j) => ({ id: `job:${j.id}`, label: j.label, group: "Start", hint: j.note })),
          ...(Object.keys(PAGES) as Page[]).map((p) => ({
            id: `go:${p}`,
            label: PAGES[p].title,
            group: "Go to",
          })),
        ]}
        onRun={(id) => {
          if (id.startsWith("job:")) runJob(id.slice(4));
          else if (id.startsWith("spec:")) {
            const sp = s.specs.find((x) => x.id === id.slice(5));
            if (!sp) return;
            go("bench", sp.stage);
            setAsk({ kind: sp.stage === "to_receive" ? "receive" : "result", id: sp.id });
          } else go(id.slice(3) as Page);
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
          </>
        )}
        onReset={() => {
          setS(seed(role));
          setViews({});
          setAsk(null);
          toasts.push("The desk is back to its sample start.");
        }}
        action={
          page === "today" || page === "bench" ? (
            <Button
              tone="primary"
              onClick={() => runJob(open("to_receive") ? "receive" : "result")}
            >
              {open("to_receive") ? `Receive ${open("to_receive")} specimens` : "Enter results"}
            </Button>
          ) : undefined
        }
        notice="Sample data throughout: invented patients, staff, tests, machines, partners and values in units. No reference range, critical limit, delta limit or QC limit is shown, and nothing here is clinical advice."
        toasts={toasts}
        dialogs={
          <>
            <BenchDialogs />
            <SendoutDialogs />
            <QualityDialogs />
          </>
        }
      >
        {body[page]}
      </DeskFrame>
    </LabContext.Provider>
  );
}
