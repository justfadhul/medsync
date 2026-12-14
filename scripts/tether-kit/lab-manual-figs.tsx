/**
 * The manual's figure makers: a whole desk page at a contained width, a specimen's or a culture's parts, the
 * Levey-Jennings charts and the Westgard rule examples. Every one renders the desk's own components inside a
 * LabFigure, over invented demo data.
 */
import type { LabState, Page, QcPlan, QcRun, Role, Spec } from "./lab-data";
import type { LiveAct } from "./lab-manual-parts";
import type { RuleId } from "./lab-westgard";
import type { ComponentType, ReactNode } from "react";

import { cx, ICON, NUM, PLACE } from "@/components/tether-kit";
import { LAB_PAGES } from "./lab";
import { BenchPage, CriticalsPage, ResultsPage } from "./lab-bench";
import { evaluate, PTS, test, useLab } from "./lab-data";
import { DowntimePage } from "./lab-downtime";
import { EquipmentPage } from "./lab-equipment";
import { HmisPage } from "./lab-hmis";
import { LabFigure } from "./lab-manual-parts";
import { MenuPage } from "./lab-menu";
import { MicroPage } from "./lab-micro";
import { OrdersPage } from "./lab-orders";
import { QualityPage } from "./lab-quality";
import { LjChart, RuleCheck } from "./lab-quality-parts";
import { AuditPage, RegisterPage, ReportsPage } from "./lab-records";
import { SchedulePage } from "./lab-schedule";
import { SendoutsPage } from "./lab-sendouts";
import { SetupPage } from "./lab-setup";
import { StockPage } from "./lab-stock";
import { StoragePage } from "./lab-storage";
import { NeedsPage, TodayPage } from "./lab-today";
import { TransfusionPage } from "./lab-transfusion";
import { westgard } from "./lab-westgard";

function Today() {
  return <TodayPage places={LAB_PAGES} />;
}
function Needs() {
  return <NeedsPage places={LAB_PAGES} />;
}

const PAGE_COMP: Record<Page, ComponentType> = {
  today: Today,
  needs: Needs,
  orders: OrdersPage,
  bench: BenchPage,
  results: ResultsPage,
  criticals: CriticalsPage,
  micro: MicroPage,
  sendouts: SendoutsPage,
  downtime: DowntimePage,
  transfusion: TransfusionPage,
  quality: QualityPage,
  equipment: EquipmentPage,
  stock: StockPage,
  register: RegisterPage,
  reports: ReportsPage,
  hmis: HmisPage,
  audit: AuditPage,
  setup: SetupPage,
  menu: MenuPage,
  schedule: SchedulePage,
  storage: StoragePage,
};

/** The page's title bar as the desk draws it, so a figure reads as that page. */
function PageHead({ page }: { page: Page }) {
  const d = LAB_PAGES[page];
  const I = d.icon;
  return (
    <div className="border-tk-line flex items-center gap-2 border-b pb-2">
      <span className="rounded-ctl bg-tk-place-tint text-tk-place-text flex size-6 shrink-0 items-center justify-center">
        <I {...ICON} className="size-3.5" />
      </span>
      <span className="text-title text-tk-ink font-semibold">{d.title}</span>
      {d.context ? <span className="text-cap text-tk-ink-3 min-w-0">{d.context}</span> : null}
    </div>
  );
}

/** A whole page of the desk, held to a height with its own scroll; full length in print. */
export function PageFig({
  page,
  view,
  role,
  prep,
  live,
}: {
  page: Page;
  view?: string;
  role?: Role;
  prep?: (d: LabState) => void;
  live?: readonly LiveAct[];
}) {
  const C = PAGE_COMP[page];
  return (
    <LabFigure
      page={page}
      view={view}
      role={role}
      prep={prep}
      hue={LAB_PAGES[page].hue}
      live={live}
      scroll
    >
      <PageHead page={page} />
      <C />
    </LabFigure>
  );
}

/** A part of the desk drawn over one specimen of the demo seed. */
export function SpecPart({
  id,
  render,
}: {
  id: string;
  render: (sp: Spec, s: LabState) => ReactNode;
}) {
  const { s } = useLab();
  const sp = s.specs.find((x) => x.id === id);
  if (!sp) return <span className="text-cap text-tk-ink-3">Specimen {id} is not in the demo.</span>;
  return <>{render(sp, s)}</>;
}

/** One line naming the demo specimen a part is drawn from. */
export function SpecLine({ id }: { id: string }) {
  const { s } = useLab();
  const sp = s.specs.find((x) => x.id === id);
  if (!sp) return null;
  const pt = PTS[sp.pt];
  return (
    <span className={cx("text-cap text-tk-ink-3", NUM)}>
      {sp.id} · {test(sp.test).name} · {pt ? pt.name : sp.pt} (invented)
    </span>
  );
}

/* ─── Quality control figures ─────────────────────────────────────────────────────────────────────── */

/** A seed plan's chart for one level, as the Quality page draws it. */
export function LjOf({ plan, level, count }: { plan: string; level: number; count?: number }) {
  const { s } = useLab();
  const p = s.plans.find((x) => x.id === plan);
  if (!p) return null;
  const t = test(p.test);
  const lv = p.levels[level]!;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className={cx("text-cap text-tk-ink-3", NUM)}>
        {t.name} · level {level + 1} · lot {lv.lot} · target {lv.mean} {t.unit}, SD {lv.sd}{" "}
        (invented)
      </span>
      <LjChart plan={p} level={level} runs={s.runs} count={count} />
    </div>
  );
}

/**
 * A made-up run of points on one control level, judged run by run with the desk's own rules, drawn on the
 * desk's own chart, with the rule check for the last run. For teaching a Westgard rule.
 */
export function RuleDemo({
  z,
  z2,
  rejects = ["1-3s", "2-2s", "R-4s", "4-1s", "10-x"],
  warns = ["1-2s"],
  note,
}: {
  /** Level 1 positions in SD, oldest first. */
  z: readonly number[];
  /** Level 2 positions, the same length, when the example needs both levels. */
  z2?: readonly number[];
  rejects?: RuleId[];
  warns?: RuleId[];
  note?: string;
}) {
  const plan: QcPlan = {
    id: "demo",
    test: "mg",
    analyser: "an1",
    levels: [
      { lot: "CM-0440", mean: 0.82, sd: 0.03 },
      ...(z2 ? [{ lot: "CM-0441", mean: 2.05, sd: 0.06 }] : []),
    ],
    when: "Two levels, every day before patients",
    rejects,
    warns,
    signed: true,
  };
  const runs: QcRun[] = [];
  z.forEach((v, i) => {
    const zz = z2 ? [v, z2[i]!] : [v];
    const e = evaluate(plan, runs, zz);
    runs.push({
      id: `demo-${i}`,
      plan: "demo",
      day: z.length - 1 - i,
      at: "07:45",
      by: "Denis Opio",
      z: zz,
      status: e.status,
      rule: e.rule,
      broken: e.broken,
      why: e.why,
      on: e.on,
    });
  });
  const last = runs.at(-1)!;
  const before = runs
    .slice(0, -1)
    .filter((r) => r.status !== "failed")
    .map((r) => r.z);
  const broken = westgard(last.z, before);
  return (
    <div className={cx("flex min-w-0 flex-col gap-3", PLACE.plum)}>
      <div className="grid min-w-0 gap-3 @2xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-cap text-tk-ink-3">
            Level 1 · target 0.82 mmol/L, SD 0.03 (invented)
          </span>
          <LjChart plan={plan} level={0} runs={runs} count={z.length} height={180} />
        </div>
        {z2 ? (
          <div className="flex min-w-0 flex-col gap-1">
            <span className="text-cap text-tk-ink-3">
              Level 2 · target 2.05 mmol/L, SD 0.06 (invented)
            </span>
            <LjChart plan={plan} level={1} runs={runs} count={z.length} height={180} />
          </div>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="text-cap text-tk-ink-3">
          The last run, checked against the plan&apos;s rules
          {last.status === "failed"
            ? ": rejected"
            : last.status === "warning"
              ? ": a warning, the run is accepted"
              : ": accepted"}
          {note ? `. ${note}` : ""}
        </span>
        <RuleCheck plan={plan} broken={broken} />
      </div>
    </div>
  );
}

/** RuleDemo inside its own LabFigure (the chart needs no desk state, but RuleCheck and LjChart read the theme). */
export function RuleFig(props: Parameters<typeof RuleDemo>[0]) {
  return (
    <LabFigure hue="plum">
      <RuleDemo {...props} />
    </LabFigure>
  );
}
