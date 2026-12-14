/**
 * Downtime's own state, kept apart from lab-data.ts so the shared file only gains a few lines: the five continuity
 * scenarios and their plans, the downtime kit, the simulated offline queue and its sync, the second person's check
 * of paper results typed back in (a gate before release), and the closing summary's figures. Type-only imports
 * from lab-data.ts, so lab-data.ts can import `paperGate` without a cycle at load time.
 *
 * Plans, owners, contacts, extensions and kit places are invented demo content. No clinical number lives here and
 * no timing rule is set (how long before a downtime is declared, how often a plan is tested): those are the
 * lab's own decisions and are left unset.
 */
import type { DowntimePeriod, LabState, PaperForm, Spec } from "./lab-data";

/* ─── Scenarios ───────────────────────────────────────────────────────────────────────────────────── */

export type Scenario = "power" | "lis" | "network" | "analyser" | "water";
export const SCENARIOS: Scenario[] = ["power", "lis", "network", "analyser", "water"];
export const SCENARIO_WORD: Record<Scenario, string> = {
  power: "Power",
  lis: "Lab system (LIS)",
  network: "Network",
  analyser: "Analyser",
  water: "Water",
};
/** The scenario as an event: "Power cut", "Network down". */
export const SCENARIO_DOWN: Record<Scenario, string> = {
  power: "Power cut",
  lis: "Lab system down",
  network: "Network down",
  analyser: "Analyser down",
  water: "No water",
};
/** A period's scenario; periods recorded before scenarios had a cause, read across where it maps. */
export const scenarioOf = (p: DowntimePeriod): Scenario | undefined =>
  p.scenario ??
  (p.cause === "tether"
    ? "lis"
    : p.cause === "power" || p.cause === "network"
      ? p.cause
      : undefined);

/** Who is told when a downtime is declared (the lab's own list, invented for the demo). */
export const TOLD_WORD = {
  shift: "Lab staff on shift",
  wards: "Ward nurses in charge",
  emergency: "Emergency unit",
  it: "Hospital IT",
  engineering: "Biomedical engineering",
  admin: "Administrator on call",
} as const;
export type Told = keyof typeof TOLD_WORD;

/* ─── Continuity plans ────────────────────────────────────────────────────────────────────────────── */

export interface PlanStep {
  id: string;
  text: string;
  /** Who does it: a role, so the plan survives staff changes. */
  owner: string;
}
export interface PlanContact {
  id: string;
  name: string;
  role: string;
  /** How to reach them: an extension or a phone, as the lab writes it. */
  reach: string;
}
export interface ContPlan {
  scenario: Scenario;
  steps: PlanStep[];
  contacts: PlanContact[];
  /** The last drill or test of this plan, if any. */
  tested?: { at: string; by: string };
  edited?: { at: string; by: string };
}
export const OWNERS = [
  "Laboratory lead",
  "Senior technologist on shift",
  "Technologist on shift",
  "Lab technician",
  "Reception clerk",
] as const;

/* ─── Kit ─────────────────────────────────────────────────────────────────────────────────────────── */

export interface KitItem {
  id: string;
  name: string;
  where: string;
  /** From the last check: present or missing, with what was noticed. */
  ok: boolean;
  note?: string;
}
export interface Kit {
  items: KitItem[];
  checked?: { at: string; by: string };
  history: { at: string; by: string; missing: string[] }[];
}

/* ─── Offline (simulated) ─────────────────────────────────────────────────────────────────────────── */

export interface Queued {
  id: string;
  at: string;
  by: string;
  kind: "receive" | "note";
  /** The specimen a receipt is for. */
  ref?: string;
  label: string;
}
export interface Conflict {
  id: string;
  queued: Queued;
  /** What another computer recorded meanwhile. */
  theirs: string;
  theirsBy: string;
  kept?: { which: "ours" | "theirs"; by: string; at: string };
}
export interface Offline {
  since: string;
  by: string;
  queue: Queued[];
  /** Changes another computer made while this one was offline, by specimen (simulated). */
  remote: Record<string, { what: string; by: string }>;
}
export interface SyncRun {
  at: string;
  applied: string[];
  conflicts: Conflict[];
}

/* ─── Back-entry check and the closing summary ────────────────────────────────────────────────────── */

/** The second person's check of a form typed back in: typed blind from the paper, then compared. */
export interface PaperCheck {
  by: string;
  at: string;
  typed: Record<string, string>;
  /** What did not match, by name ("Hospital number", "Collected", a result's name). */
  diff: string[];
  state: "match" | "mismatch" | "resolved";
  fix?: { by: string; at: string; how: FixHow; note: string };
}
export const FIX_WORD = {
  correct: "Correct the entry to what the paper says",
  entry_right: "The entry was right; the check was misread",
  withdraw: "Withdraw the entry and type the form again",
} as const;
export type FixHow = keyof typeof FIX_WORD;

export interface Closing {
  by: string;
  at: string;
  mins: number;
  paper: number;
  backEntered: number;
  missing: string[];
  lessons: string;
}

export interface DtState {
  offline: Offline | null;
  sync: SyncRun | null;
  plans: ContPlan[];
  kit: Kit;
}

/** The asks this page opens (`{ kind: "dt", act, id }`). */
export type DtAct =
  | "declare"
  | "end"
  | "close"
  | "return"
  | "check"
  | "resolve"
  | "plan"
  | "plantest"
  | "kit";

/* ─── Derived ─────────────────────────────────────────────────────────────────────────────────────── */

export const liveDowntime = (s: LabState) => s.downtime.find((p) => p.to === null);
export const formNo = (no: string) => Number(no.replace(/\D/g, ""));
export const fmtNo = (n: number) => `DF-${String(n).padStart(4, "0")}`;

/** The form a specimen was typed in from, while its entry is still open (not released or rejected). */
export function paperFormOf(s: LabState, sp: Spec): PaperForm | undefined {
  if (!sp.downtimeForm || sp.stage === "released" || sp.stage === "rejected") return undefined;
  return s.forms.find((f) => f.no === sp.downtimeForm && f.state === "entered");
}

/** Forms typed back in that still need the second person, or whose mismatch is unresolved. */
export function checksOpen(s: LabState) {
  return s.forms.filter((f) => {
    if (f.state !== "entered" || f.check?.state === "match" || f.check?.state === "resolved")
      return false;
    const sp = s.specs.find((x) => x.downtimeForm === f.no);
    return !!sp && sp.stage !== "released" && sp.stage !== "rejected";
  });
}

/** The fifth gate before release, for a result typed in from a paper form. */
export function paperGate(s: LabState, sp: Spec) {
  const f = paperFormOf(s, sp);
  if (!f) return [];
  const c = f.check;
  return [
    {
      id: "paper",
      label: "Paper",
      ok: c?.state === "match" || c?.state === "resolved",
      word: !c
        ? `Typed in from form ${f.no}: a second person checks it against the paper`
        : c.state === "match"
          ? `Checked against form ${f.no} by ${c.by}`
          : c.state === "resolved"
            ? `Mismatch resolved by ${c.fix?.by}: ${c.fix?.note}`
            : `Does not match form ${f.no}: ${c.diff.join(", ")}. Resolve it first`,
    },
  ];
}

/** Forms out for a period that never came back, and numbers skipped inside its run, as form numbers. */
export function missingForms(s: LabState, p: DowntimePeriod): string[] {
  const mine = s.forms.filter((f) => f.period === p.id);
  const out = p.to === null ? [] : mine.filter((f) => f.state === "issued").map((f) => f.no);
  const nums = mine.map((f) => formNo(f.no));
  const gaps: string[] = [];
  if (nums.length) {
    for (let n = Math.min(...nums); n <= Math.max(...nums); n++)
      if (!s.forms.some((f) => formNo(f.no) === n)) gaps.push(fmtNo(n));
  }
  return [...out, ...gaps].sort();
}

const clockMins = (when: string) => {
  const m = /(\d{2}):(\d{2})\s*$/.exec(when);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
};
/** Minutes from start to end (same day, or over midnight), or to `now` while live. */
export function durationOf(p: DowntimePeriod, now: string) {
  const d = clockMins(p.to ?? now) - clockMins(p.from);
  return d < 0 ? d + 24 * 60 : d;
}
export const minsSay = (m: number) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;

/** The closing summary's figures, from the forms as they stand. */
export function closingFigures(s: LabState, p: DowntimePeriod, now: string) {
  const mine = s.forms.filter((f) => f.period === p.id);
  const paper = mine.filter((f) => f.test && (f.state === "to_enter" || f.state === "entered"));
  const toEnter = mine.filter((f) => f.state === "to_enter");
  const open = checksOpen(s).filter((f) => f.period === p.id);
  return {
    mins: durationOf(p, now),
    paper: paper.length,
    backEntered: mine.filter((f) => f.state === "entered").length,
    toEnter: toEnter.length,
    checks: open.length,
    missing: missingForms(s, p),
    out: mine.filter((f) => f.state === "issued").length,
  };
}

/** Where a period stands: live, ended with paper still to clear, or closed with its summary. */
export const periodState = (p: DowntimePeriod) =>
  p.to === null ? "live" : p.closing ? "closed" : "ended";
export const PERIOD_WORD = { live: "Live", ended: "Ended, not closed", closed: "Closed" } as const;

/** The nav count: paper to type in, checks to do, sync conflicts to resolve. */
export const dtCount = (s: LabState) =>
  s.forms.filter((f) => f.state === "to_enter").length +
  checksOpen(s).length +
  (s.dt.sync?.conflicts.filter((c) => !c.kept).length ?? 0);

/* ─── Sample start ────────────────────────────────────────────────────────────────────────────────── */

const step = (scenario: Scenario, i: number, text: string, owner: string): PlanStep => ({
  id: `${scenario}-${i}`,
  text,
  owner,
});

/** Invented plans, contacts and kit for the demo; the lab writes its own. */
export function dtSeed(): DtState {
  const lead = "Moses Tumusiime";
  const it = {
    id: "c-it",
    name: "Hospital IT desk",
    role: "Network and computers",
    reach: "Ext. 210",
  };
  const eng = {
    id: "c-eng",
    name: "Biomedical engineering",
    role: "Analysers and power to them",
    reach: "Ext. 232",
  };
  const leadC = { id: "c-lead", name: lead, role: "Laboratory lead", reach: "Ext. 201" };
  return {
    offline: null,
    sync: null,
    plans: [
      {
        scenario: "power",
        steps: [
          step(
            "power",
            1,
            "Check which analysers and fridges are on backup power",
            "Technologist on shift",
          ),
          step(
            "power",
            2,
            "Stop loading new runs on analysers without backup power",
            "Technologist on shift",
          ),
          step("power", 3, "Note fridge and freezer temperatures by hand", "Lab technician"),
          step("power", 4, "Tell the wards which tests are paused", "Senior technologist on shift"),
          step(
            "power",
            5,
            "When power returns, run QC before any patient sample",
            "Senior technologist on shift",
          ),
        ],
        contacts: [
          leadC,
          eng,
          { id: "c-works", name: "Hospital works", role: "Generator", reach: "Ext. 240" },
        ],
        tested: { at: "Monday 16 November", by: lead },
      },
      {
        scenario: "lis",
        steps: [
          step(
            "lis",
            1,
            "Declare the downtime and hand out numbered paper forms",
            "Laboratory lead",
          ),
          step("lis", 2, "Receive specimens in the paper register", "Reception clerk"),
          step(
            "lis",
            3,
            "Write results on the numbered forms; phone criticals",
            "Technologist on shift",
          ),
          step(
            "lis",
            4,
            "Keep every used and spoilt form in the downtime box",
            "Technologist on shift",
          ),
          step(
            "lis",
            5,
            "Type every form back in; a second person checks each one",
            "Senior technologist on shift",
          ),
        ],
        contacts: [leadC, it],
        tested: { at: "Tuesday 8 September", by: lead },
      },
      {
        scenario: "network",
        steps: [
          step(
            "network",
            1,
            "Check whether this computer still works on its own",
            "Technologist on shift",
          ),
          step("network", 2, "Receive on this computer; the receipts queue", "Reception clerk"),
          step("network", 3, "Phone results the wards cannot see", "Technologist on shift"),
          step("network", 4, "If it lasts, declare a downtime and go to paper", "Laboratory lead"),
          step(
            "network",
            5,
            "On reconnect, resolve every sync conflict before release",
            "Senior technologist on shift",
          ),
        ],
        contacts: [leadC, it],
      },
      {
        scenario: "analyser",
        steps: [
          step(
            "analyser",
            1,
            "Mark the analyser down on the Equipment page",
            "Technologist on shift",
          ),
          step(
            "analyser",
            2,
            "Move urgent tests to the backup analyser or a manual method",
            "Senior technologist on shift",
          ),
          step("analyser", 3, "Refer what cannot be run to a partner lab", "Laboratory lead"),
          step("analyser", 4, "Call the maker's engineer", "Laboratory lead"),
        ],
        contacts: [
          leadC,
          eng,
          {
            id: "c-maker",
            name: "Analyser maker's engineer",
            role: "Service contract",
            reach: "On the service sticker",
          },
        ],
        tested: { at: "Thursday 22 October", by: "Esther Kyomuhendo" },
      },
      {
        scenario: "water",
        steps: [
          step(
            "water",
            1,
            "Check which analysers need water and how much is stored",
            "Technologist on shift",
          ),
          step(
            "water",
            2,
            "Pause analysers that cannot run without water",
            "Technologist on shift",
          ),
          step("water", 3, "Ask hospital works for an estimate", "Laboratory lead"),
        ],
        contacts: [
          leadC,
          { id: "c-works", name: "Hospital works", role: "Water supply", reach: "Ext. 240" },
        ],
      },
    ],
    kit: {
      items: [
        {
          id: "forms",
          name: "Numbered paper forms",
          where: "Downtime box, reception shelf",
          ok: true,
        },
        { id: "labels", name: "Blank specimen labels", where: "Downtime box", ok: true },
        { id: "pens", name: "Pens and markers", where: "Downtime box", ok: true },
        {
          id: "ranges",
          name: "Printed reference ranges and critical limits",
          where: "Downtime box, in a sleeve",
          ok: false,
          note: "Last copy taken to the wards",
        },
        {
          id: "phones",
          name: "Printed phone list",
          where: "Wall by the reception phone",
          ok: true,
        },
      ],
      checked: { at: "Monday 30 November", by: "Esther Kyomuhendo" },
      history: [
        {
          at: "Monday 30 November",
          by: "Esther Kyomuhendo",
          missing: ["Printed reference ranges and critical limits"],
        },
      ],
    },
  };
}
