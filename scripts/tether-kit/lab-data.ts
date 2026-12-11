/**
 * Sample data for the lab desk preview. Everything is invented and says so: patients "Patient One-1", staff "Lab
 * technologist A", tests "Sample test A", values in "units". No reference range, critical limit, delta limit or QC
 * limit appears anywhere: where the real workspace holds one it is a signed rule, and the preview only names it.
 * The shape follows the real workspace (`lib/lab/places.ts`): Today, Bench, Send-outs, Quality, Reports, Set-up,
 * and Needs you.
 */
import { createContext, useContext } from "react";

export type Page = "today" | "needs" | "bench" | "sendouts" | "quality" | "reports" | "setup";
export type Role = "tech" | "lead";
export const ROLE_WORD: Record<Role, string> = { tech: "Lab technologist", lead: "Lab lead" };
export const ROLE_NAME: Record<Role, string> = { tech: "Lab technologist A", lead: "Lab lead A" };
export const HOSPITAL = "Sample Hospital";
export const NOW = { day: "Friday 11 December", time: "10:40" };
export const UNIT = "units";

export const PTS: Record<string, { name: string; no: string }> = {
  p1: { name: "Patient One-1", no: "SH-0101" },
  p2: { name: "Patient Two-2", no: "SH-0102" },
  p3: { name: "Patient Three-3", no: "SH-0103" },
  p4: { name: "Patient Four-4", no: "SH-0104" },
  p5: { name: "Patient Five-5", no: "SH-0105" },
  p6: { name: "Patient Six-6", no: "SH-0106" },
  p7: { name: "Patient Seven-7", no: "SH-0107" },
  p8: { name: "Patient Eight-8", no: "SH-0108" },
};
export const ptLine = (id: string) => `${PTS[id]!.name} · ${PTS[id]!.no}`;

export const ANALYSERS = [
  { id: "an1", name: "Sample analyser A", section: "Section A" },
  { id: "an2", name: "Sample analyser B", section: "Section B" },
  { id: "man", name: "Manual bench", section: "Section B" },
] as const;
export type AnalyserId = (typeof ANALYSERS)[number]["id"];
export const analyser = (id: string) => ANALYSERS.find((a) => a.id === id)!;

export const TESTS = [
  { id: "a", name: "Sample test A", section: "Section A", on: "an1", sendOut: false },
  { id: "b", name: "Sample test B", section: "Section A", on: "an1", sendOut: false },
  { id: "c", name: "Sample test C", section: "Section B", on: "an2", sendOut: false },
  { id: "d", name: "Sample test D", section: "Section B", on: "man", sendOut: false },
  { id: "e", name: "Sample test E", section: "Sent out", on: "man", sendOut: true },
  { id: "f", name: "Sample test F", section: "Sent out", on: "man", sendOut: true },
] as const;
export const test = (id: string) => TESTS.find((t) => t.id === id)!;
export const STAFF = ["Lab technologist A", "Lab technologist B", "Lab lead A"] as const;

export type Stage = "to_receive" | "to_result" | "prelim" | "released" | "rejected";
export const STAGE_WORD: Record<Stage, string> = {
  to_receive: "To receive",
  to_result: "To result",
  prelim: "Preliminary",
  released: "Released",
  rejected: "Rejected",
};
export interface Call {
  at: string;
  to: string;
  outcome: "reached" | "no_answer";
  by: string;
}
export interface Spec {
  id: string;
  pt: string;
  test: string;
  from: string;
  urgent?: boolean;
  collected: string;
  stage: Stage;
  value?: string;
  comment?: string;
  prev?: { value: string; at: string };
  /** Held by the signed delta rule until someone decides. */
  delta?: "held" | "accepted" | "repeat";
  critical?: { by: string; at: string; calls: Call[]; ack?: string };
  by?: string;
  at?: string;
  rejected?: string;
  downtime?: boolean;
}

export type SoStage = "to_pack" | "in_transit" | "at_partner" | "result_back" | "matched";
export const SO_WORD: Record<SoStage, string> = {
  to_pack: "To pack",
  in_transit: "In transit",
  at_partner: "At the partner",
  result_back: "Result back",
  matched: "Matched",
};
export interface SendOut {
  id: string;
  pt: string;
  test: string;
  partner: string;
  stage: SoStage;
  manifest?: string;
  due: string;
  overdue?: boolean;
  followed?: string;
}
export interface Manifest {
  id: string;
  partner: string;
  courier: string;
  packed: string;
  items: string[];
  state: "sent" | "received";
}
export interface Unmatched {
  id: string;
  partner: string;
  ref: string;
  test: string;
  nameOnReport: string;
  arrived: string;
  matched?: string;
}
export interface Partner {
  id: string;
  name: string;
  tests: string[];
  contact: string;
  agreed: string;
}
export interface Connection {
  id: string;
  name: string;
  kind: string;
  state: "connected" | "down";
  last: string;
}

export interface QcPlan {
  id: string;
  test: string;
  analyser: AnalyserId;
  levels: string;
  when: string;
  signed: boolean;
}
export interface QcRun {
  id: string;
  analyser: AnalyserId;
  test: string;
  level: string;
  at: string;
  by: string;
  value: string;
  result: "within" | "outside";
  fixed?: string;
}
export interface Lot {
  id: string;
  name: string;
  lot: string;
  expires: string;
  onHand: number;
  state: "in_use" | "new" | "finished";
  started?: string;
}
export interface Equipment {
  id: string;
  name: string;
  kind: string;
  last: string;
  next: string;
  due?: boolean;
  out?: boolean;
  log: { at: string; what: string; by: string }[];
}
export interface Eqa {
  id: string;
  scheme: string;
  round: string;
  due: string;
  state: "to_run" | "submitted" | "report_back";
}
export interface Poct {
  id: string;
  device: string;
  ward: string;
  lastCheck: string;
  due?: boolean;
  operators: number;
}
export interface Nc {
  id: string;
  title: string;
  kind: string;
  found: string;
  by: string;
  owner: string | null;
  status: "open" | "closed";
  action?: string;
}
export interface SignItem {
  id: string;
  group: string;
  title: string;
  by: string;
  effect: string;
  signed?: string;
}
export interface HmisRow {
  test: string;
  done: number;
}

export interface LabState {
  seq: number;
  role: Role;
  sim: number;
  specs: Spec[];
  sendouts: SendOut[];
  manifests: Manifest[];
  unmatched: Unmatched[];
  partners: Partner[];
  connections: Connection[];
  plans: QcPlan[];
  runs: QcRun[];
  lots: Lot[];
  equipment: Equipment[];
  eqa: Eqa[];
  poct: Poct[];
  ncs: Nc[];
  signs: SignItem[];
  hmis: "draft" | "checked" | "submitted";
}

/** An analyser is on hold while its latest run for any test is outside limits and not yet corrected. */
export const onHold = (s: LabState, id: string) =>
  s.runs.some((r) => r.analyser === id && r.result === "outside" && !r.fixed);
export const qcToday = (s: LabState, id: string) =>
  s.runs.find((r) => r.analyser === id && r.at.startsWith("today"));

export function seed(role: Role = "tech"): LabState {
  return {
    seq: 300,
    role,
    sim: 0,
    hmis: "draft",
    specs: [
      {
        id: "LB-4118",
        pt: "p1",
        test: "a",
        from: "Sample Ward A",
        urgent: true,
        collected: "10:05",
        stage: "to_receive",
      },
      {
        id: "LB-4119",
        pt: "p2",
        test: "c",
        from: "Medical outpatients",
        collected: "10:12",
        stage: "to_receive",
      },
      {
        id: "LB-4120",
        pt: "p3",
        test: "e",
        from: "Children's outpatients",
        collected: "10:20",
        stage: "to_receive",
      },
      {
        id: "LB-4110",
        pt: "p4",
        test: "a",
        from: "Sample Ward B",
        urgent: true,
        collected: "09:10",
        stage: "to_result",
        prev: { value: "12", at: "Wed 9 Dec" },
      },
      {
        id: "LB-4111",
        pt: "p5",
        test: "b",
        from: "Medical outpatients",
        collected: "09:25",
        stage: "to_result",
      },
      {
        id: "LB-4112",
        pt: "p6",
        test: "c",
        from: "Sample Ward A",
        collected: "09:30",
        stage: "to_result",
      },
      {
        id: "LB-4113",
        pt: "p7",
        test: "d",
        from: "Medical outpatients",
        collected: "09:41",
        stage: "to_result",
      },
      {
        id: "LB-4104",
        pt: "p8",
        test: "b",
        from: "Sample Ward A",
        collected: "08:20",
        stage: "prelim",
        value: "31",
        prev: { value: "18", at: "Thu 10 Dec" },
        delta: "held",
        by: "Lab technologist B",
        at: "09:02",
      },
      {
        id: "LB-4105",
        pt: "p2",
        test: "a",
        from: "Medical outpatients",
        collected: "08:32",
        stage: "prelim",
        value: "14",
        by: "Lab technologist A",
        at: "09:15",
      },
      {
        id: "LB-4098",
        pt: "p5",
        test: "a",
        from: "Sample Ward B",
        urgent: true,
        collected: "07:40",
        stage: "released",
        value: "44",
        by: "Lab technologist B",
        at: "08:10",
        critical: {
          by: "Lab technologist B",
          at: "08:10",
          calls: [
            {
              at: "08:14",
              to: "Sample Ward B desk",
              outcome: "no_answer",
              by: "Lab technologist B",
            },
          ],
        },
      },
      {
        id: "LB-4096",
        pt: "p1",
        test: "b",
        from: "Sample Ward A",
        collected: "07:15",
        stage: "released",
        value: "9",
        by: "Lab technologist A",
        at: "07:58",
      },
      {
        id: "LB-4095",
        pt: "p3",
        test: "d",
        from: "Children's outpatients",
        collected: "07:05",
        stage: "released",
        value: "Sample text result",
        by: "Lab technologist A",
        at: "07:50",
      },
      {
        id: "LB-4101",
        pt: "p6",
        test: "c",
        from: "Sample Ward A",
        collected: "08:02",
        stage: "rejected",
        rejected: "Unlabelled",
        by: "Lab technologist A",
        at: "08:20",
      },
    ],
    sendouts: [
      { id: "SO-207", pt: "p7", test: "e", partner: "pa", stage: "to_pack", due: "Mon 14 Dec" },
      { id: "SO-206", pt: "p4", test: "f", partner: "pb", stage: "to_pack", due: "Tue 15 Dec" },
      {
        id: "SO-205",
        pt: "p2",
        test: "e",
        partner: "pa",
        stage: "in_transit",
        manifest: "MF-31",
        due: "Mon 14 Dec",
      },
      {
        id: "SO-201",
        pt: "p8",
        test: "f",
        partner: "pb",
        stage: "at_partner",
        manifest: "MF-30",
        due: "Wed 9 Dec",
        overdue: true,
      },
      {
        id: "SO-199",
        pt: "p1",
        test: "e",
        partner: "pa",
        stage: "result_back",
        manifest: "MF-29",
        due: "Thu 10 Dec",
      },
    ],
    manifests: [
      {
        id: "MF-31",
        partner: "pa",
        courier: "Courier A",
        packed: "today 08:30",
        items: ["SO-205"],
        state: "sent",
      },
      {
        id: "MF-30",
        partner: "pb",
        courier: "Courier B",
        packed: "Fri 4 Dec",
        items: ["SO-201"],
        state: "received",
      },
      {
        id: "MF-29",
        partner: "pa",
        courier: "Courier A",
        packed: "Thu 3 Dec",
        items: ["SO-199"],
        state: "received",
      },
    ],
    unmatched: [
      {
        id: "um1",
        partner: "pa",
        ref: "REF-88412",
        test: "e",
        nameOnReport: "Patient One 1 (spelt differently)",
        arrived: "today 09:48",
      },
    ],
    partners: [
      {
        id: "pa",
        name: "Sample reference lab A",
        tests: ["e"],
        contact: "Sample desk A",
        agreed: "3 working days",
      },
      {
        id: "pb",
        name: "Sample reference lab B",
        tests: ["f"],
        contact: "Sample desk B",
        agreed: "5 working days",
      },
    ],
    connections: [
      {
        id: "c1",
        name: "Sample analyser A",
        kind: "Analyser link",
        state: "connected",
        last: "10:39",
      },
      {
        id: "c2",
        name: "Sample analyser B",
        kind: "Analyser link",
        state: "connected",
        last: "10:38",
      },
      {
        id: "c3",
        name: "Sample reference lab A",
        kind: "Results feed",
        state: "connected",
        last: "09:48",
      },
      {
        id: "c4",
        name: "Sample reference lab B",
        kind: "Results feed",
        state: "down",
        last: "Tue 8 Dec",
      },
    ],
    plans: [
      {
        id: "qp1",
        test: "a",
        analyser: "an1",
        levels: "Two levels",
        when: "Every day before patients",
        signed: true,
      },
      {
        id: "qp2",
        test: "b",
        analyser: "an1",
        levels: "Two levels",
        when: "Every day before patients",
        signed: true,
      },
      {
        id: "qp3",
        test: "c",
        analyser: "an2",
        levels: "Two levels",
        when: "Every day before patients",
        signed: true,
      },
      {
        id: "qp4",
        test: "d",
        analyser: "man",
        levels: "One level",
        when: "Each new lot",
        signed: false,
      },
    ],
    runs: [
      {
        id: "QC-512",
        analyser: "an2",
        test: "c",
        level: "Level 2",
        at: "today 07:52",
        by: "Lab technologist B",
        value: "27",
        result: "outside",
      },
      {
        id: "QC-511",
        analyser: "an2",
        test: "c",
        level: "Level 1",
        at: "today 07:50",
        by: "Lab technologist B",
        value: "11",
        result: "within",
      },
      {
        id: "QC-510",
        analyser: "an1",
        test: "a",
        level: "Level 1",
        at: "today 07:40",
        by: "Lab technologist A",
        value: "10",
        result: "within",
      },
      {
        id: "QC-509",
        analyser: "an1",
        test: "b",
        level: "Level 1",
        at: "today 07:42",
        by: "Lab technologist A",
        value: "20",
        result: "within",
      },
      {
        id: "QC-498",
        analyser: "an1",
        test: "a",
        level: "Level 1",
        at: "Thu 10 Dec, 07:38",
        by: "Lab technologist B",
        value: "10",
        result: "within",
      },
    ],
    lots: [
      {
        id: "lt1",
        name: "Sample reagent A",
        lot: "RA-2207",
        expires: "Jun 2027",
        onHand: 14,
        state: "in_use",
        started: "Mon 2 Nov",
      },
      {
        id: "lt2",
        name: "Sample reagent A",
        lot: "RA-2301",
        expires: "Nov 2027",
        onHand: 40,
        state: "new",
      },
      {
        id: "lt3",
        name: "Sample reagent C",
        lot: "RC-0918",
        expires: "Jan 2027",
        onHand: 6,
        state: "in_use",
        started: "Mon 5 Oct",
      },
      {
        id: "lt4",
        name: "Sample control material",
        lot: "CM-0440",
        expires: "Mar 2027",
        onHand: 9,
        state: "in_use",
        started: "Tue 1 Sep",
      },
    ],
    equipment: [
      {
        id: "eq1",
        name: "Sample analyser A",
        kind: "Analyser",
        last: "Mon 7 Dec",
        next: "Mon 14 Dec",
        log: [{ at: "Mon 7 Dec", what: "Weekly maintenance", by: "Lab technologist A" }],
      },
      {
        id: "eq2",
        name: "Sample analyser B",
        kind: "Analyser",
        last: "Fri 27 Nov",
        next: "Fri 4 Dec",
        due: true,
        log: [{ at: "Fri 27 Nov", what: "Weekly maintenance", by: "Lab technologist B" }],
      },
      {
        id: "eq3",
        name: "Sample centrifuge",
        kind: "Centrifuge",
        last: "Tue 1 Dec",
        next: "Fri 1 Jan",
        log: [],
      },
      {
        id: "eq4",
        name: "Specimen fridge",
        kind: "Fridge",
        last: "today 08:00",
        next: "today 16:00",
        log: [],
      },
    ],
    eqa: [
      {
        id: "eq-a",
        scheme: "Sample scheme A",
        round: "Round 4",
        due: "Fri 18 Dec",
        state: "to_run",
      },
      {
        id: "eq-b",
        scheme: "Sample scheme B",
        round: "Round 3",
        due: "Mon 30 Nov",
        state: "submitted",
      },
      {
        id: "eq-c",
        scheme: "Sample scheme A",
        round: "Round 3",
        due: "Fri 18 Sep",
        state: "report_back",
      },
    ],
    poct: [
      {
        id: "po1",
        device: "Sample bedside meter 1",
        ward: "Sample Ward A",
        lastCheck: "today 07:10",
        operators: 6,
      },
      {
        id: "po2",
        device: "Sample bedside meter 2",
        ward: "Sample Ward B",
        lastCheck: "Wed 9 Dec",
        due: true,
        operators: 4,
      },
    ],
    ncs: [
      {
        id: "NC-044",
        title: "Unlabelled specimen from Sample Ward A",
        kind: "Before the test",
        found: "today 08:20",
        by: "Lab technologist A",
        owner: null,
        status: "open",
      },
      {
        id: "NC-043",
        title: "Sample analyser B: control outside limits",
        kind: "Quality control",
        found: "today 07:52",
        by: "Lab technologist B",
        owner: "Lab technologist B",
        status: "open",
      },
      {
        id: "NC-039",
        title: "Send-out returned late by Sample reference lab B",
        kind: "After the test",
        found: "Tue 1 Dec",
        by: "Lab lead A",
        owner: "Lab lead A",
        status: "closed",
        action: "Raised with the partner; agreed turnaround restated",
      },
    ],
    signs: [
      {
        id: "sg1",
        group: "Result safety",
        title: "Critical result rules",
        by: "Clinical Safety Officer draft",
        effect:
          "Until signed, automatic critical flagging is off: a result is marked critical by hand.",
      },
      {
        id: "sg2",
        group: "Quality plans",
        title: "QC plan for Sample test D",
        by: "Lab technologist B",
        effect: "Until signed, Sample test D has no QC gate before release.",
      },
      {
        id: "sg3",
        group: "Tests",
        title: "New test: Sample test G",
        by: "Lab technologist A",
        effect: "Until signed, the test cannot be ordered.",
      },
      {
        id: "sg4",
        group: "Partners and machines",
        title: "Sample reference lab B: results feed",
        by: "Lab lead A",
        effect: "Signed and in use.",
        signed: "Lab lead A, Mon 2 Nov",
      },
    ],
  };
}

export type Ask =
  | { kind: "receive" | "result" | "call" | "delta" | "view"; id: string }
  | { kind: "downtime" | "manifest" | "partner" | "qcrun" | "nc" }
  | {
      kind: "match" | "follow" | "qcfix" | "lot" | "maint" | "eqa" | "poct" | "ncopen" | "sign";
      id: string;
    }
  | null;

export interface LabDesk {
  s: LabState;
  mut: (fn: (d: LabState) => void) => void;
  say: (text: string) => void;
  go: (page: Page, view?: string) => void;
  view: (page: Page, first: string) => string;
  setView: (page: Page, view: string) => void;
  ask: Ask;
  setAsk: (a: Ask) => void;
  role: Role;
  me: string;
  lead: boolean;
}
export const LabContext = createContext<LabDesk | null>(null);
export function useLab(): LabDesk {
  const d = useContext(LabContext);
  if (!d) throw new Error("The lab desk is not mounted");
  return d;
}
export const LEAD_ONLY = "Only the lab lead does this. Change who is signed in under Demo.";
