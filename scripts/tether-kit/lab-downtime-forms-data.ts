/**
 * The downtime paper forms kit: which forms there are, who uses them, and the figures their printed sheets are laid
 * out with (sheet sizes from lab-print.tsx). Numbered result slips take the next DF numbers and are recorded in
 * `s.forms` (issued to the live downtime, else into the blank stock), so the missing-number checks keep working.
 * Downtime lab numbers on the reception log (DL-0001…) continue from the last print recorded in `s.prints`.
 *
 * No clinical number lives here: units, decimals, ranges, critical limits, QC targets and temperature bands are
 * read from the desk's own data when a sheet is drawn, and left unset where the desk has none.
 */
import type { LabState, Spec } from "./lab-data";
import type { Paper } from "./lab-print";

import { test } from "./lab-data";
import { liveDowntime } from "./lab-downtime-data";
import { PAPER } from "./lab-print";

/* ─── The kit ─────────────────────────────────────────────────────────────────────────────────────── */

export type FormId =
  | "reception"
  | "worksheet"
  | "slip"
  | "criticals"
  | "qc"
  | "temps"
  | "ranges"
  | "request";

export interface FormDef {
  id: FormId;
  name: string;
  /** What it is for, in a few words. */
  use: string;
  who: string;
  /** How many to print: said per form, from the desk where it can be. */
  numbered?: boolean;
  /** "Print with today's work" fills it from the desk; a reference card prints one way only. */
  today?: string;
  /** Prints one way only (the reference card) or comes from another tool. */
  single?: boolean;
}

export const FORMS: FormDef[] = [
  {
    id: "reception",
    name: "Specimen reception log",
    use: "Receive specimens on paper, with downtime lab numbers already printed",
    who: "Reception clerk",
    today: "Specimens waiting to be received",
  },
  {
    id: "worksheet",
    name: "Bench worksheet",
    use: "Write results at the bench, one row per specimen, a column per result",
    who: "Technologist on shift",
    today: "Specimens on the bench now",
  },
  {
    id: "slip",
    name: "Paper result slip",
    use: "The numbered form the ward gets: ward copy and lab copy",
    who: "Technologist on shift, then the ward",
    numbered: true,
    today: "One slip per specimen on the bench",
  },
  {
    id: "criticals",
    name: "Critical result phone log",
    use: "Every critical phoned: to whom, read back, how long it took",
    who: "Technologist on shift",
    today: "Criticals not yet acknowledged",
  },
  {
    id: "qc",
    name: "QC log sheet",
    use: "Control runs during the downtime, judged against the plan's rules",
    who: "Technologist on shift",
    today: "The desk's QC plans, levels and lots",
  },
  {
    id: "temps",
    name: "Temperature log",
    use: "Fridges, freezers, incubators and rooms, twice a day, against their bands",
    who: "Lab technician",
    today: "Today's readings so far",
  },
  {
    id: "ranges",
    name: "Reference ranges and critical limits",
    use: "The card for the downtime box: ranges and limits the desk applies today",
    who: "Everyone on the bench",
    single: true,
  },
  {
    id: "request",
    name: "Lab request form (from the request tool)",
    use: "The ward's request on paper",
    who: "Wards, then reception",
    single: true,
  },
];
export const formDef = (id: string) => FORMS.find((f) => f.id === id);

/* ─── Sheet figures ───────────────────────────────────────────────────────────────────────────────── */

export interface Metrics {
  paper: Paper;
  /** Printable width and height inside the margins, in mm (the sheet is a hair shorter, so counts stay exact). */
  w: number;
  h: number;
  /** One em and one line of body text, in mm. */
  em: number;
  line: number;
  /** A write-in row, the form head, and the most result columns side by side. */
  row: number;
  head: number;
  cols: number;
}
export function metrics(paper: Paper): Metrics {
  const P = PAPER[paper];
  const em = P.pt * 0.3528;
  return {
    paper,
    w: P.w - P.m[1] * 2,
    h: P.h - P.m[0] - P.m[2] - 0.4,
    em,
    line: em * 1.35,
    row: paper === "A4" ? 8 : 7,
    head: paper === "A4" ? 17 : 15,
    cols: paper === "A4" ? 5 : 3,
  };
}
/** Lines a text takes in a column `mm` wide at `size` em, wrapped by words and counted generously. */
export function linesOf(text: string, mm: number, size: number, m: Metrics) {
  const per = Math.max(3, Math.floor((mm - 2.2) / (m.em * size * 0.6)));
  return text.split("\n").reduce((n, para) => {
    let count = 1;
    let len = 0;
    for (const w of para.split(" ")) {
      if (w.length > per) {
        count += Math.ceil(w.length / per) - (len ? 0 : 1);
        len = w.length % per;
      } else if (len && len + 1 + w.length > per) {
        count += 1;
        len = w.length;
      } else len += (len ? 1 : 0) + w.length;
    }
    return n + count;
  }, 0);
}

/* ─── Numbers ─────────────────────────────────────────────────────────────────────────────────────── */

const fmt = (prefix: string, n: number) => `${prefix}-${String(n).padStart(4, "0")}`;
/** The next `n` DF numbers after every number the desk has seen. */
export function nextForms(s: LabState, n: number): string[] {
  const last = Math.max(0, ...s.forms.map((f) => Number(f.no.replace(/\D/g, "")) || 0));
  return Array.from({ length: n }, (_, i) => fmt("DF", last + 1 + i));
}
/** The next downtime lab number for the reception log, after the last range recorded as printed. */
export function nextLabNo(s: LabState): number {
  const seen = s.prints.flatMap((p) =>
    [...p.what.matchAll(/DL-(\d{4})/g)].map((x) => Number(x[1])),
  );
  return Math.max(0, ...seen) + 1;
}
export const labNo = (n: number) => fmt("DL", n);
/** Where new numbered forms go: issued to the live downtime, else into the blank stock. */
export function issueTo(s: LabState) {
  const live = liveDowntime(s);
  return live
    ? { state: "issued" as const, period: live.id, word: `issued to ${live.id}, the live downtime` }
    : { state: "reserved" as const, period: undefined, word: "into the blank stock" };
}

/* ─── Today's work ────────────────────────────────────────────────────────────────────────────────── */

/** In the lab and not yet resulted: what a worksheet or a slip is printed for. */
export const onBench = (s: LabState) =>
  s.specs.filter(
    (x) => (x.stage === "received" || x.stage === "analyser") && x.from !== "From a paper form",
  );
export const waiting = (s: LabState) => s.specs.filter((x) => x.stage === "to_receive");
export const openCriticals = (s: LabState) => s.alerts.filter((a) => a.state === "open");
export const openCultures = (s: LabState) => s.micro.cultures.filter((c) => !c.final);
/** Units that keep a temperature: a band on the label, or readings taken. */
export const tempUnits = (s: LabState) =>
  s.equipment.filter((e) => !e.retired && (e.band || e.temps?.length || e.tempDays?.length));

export type Bench = "haem" | "chem" | "para" | "sero" | "micro";
export const BENCH_WORD: Record<Bench, string> = {
  haem: "Haematology",
  chem: "Clinical chemistry",
  para: "Parasitology",
  sero: "Serology",
  micro: "Microbiology",
};
export const BENCHES: Bench[] = ["haem", "chem", "para", "sero", "micro"];
/** What "today's work" holds for a form, in words, or why there is none. */
export function todayCount(s: LabState, id: FormId, bench: Bench = "haem"): number {
  switch (id) {
    case "reception":
      return waiting(s).length;
    case "worksheet":
      return bench === "micro"
        ? openCultures(s).length
        : onBench(s).filter((x) => sectionOf(x) === bench).length;
    case "slip":
      return onBench(s).filter((x) => sectionOf(x) !== "ref").length;
    case "criticals":
      return openCriticals(s).length;
    case "qc":
      return s.plans.length;
    case "temps":
      return tempUnits(s).length + (s.eqx?.rooms.length ?? 0);
    default:
      return 0;
  }
}
const sectionOf = (sp: Spec) => test(sp.test).section;
